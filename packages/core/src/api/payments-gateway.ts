import { err, ok, type Result } from "../lib/index.js";
import type { ClockPort, HttpPort } from "../ports/index.js";
import { type CapabilityName, createCapabilityRegistry } from "./capabilities.js";
import type { Credential } from "./credential.js";
import { type ApiResponse, ApiTransportError, createApiClient } from "./http/api-client.js";
import {
  type ClientInfo,
  withAuthorization,
  withCapabilityProbe,
  withClientHeaders,
  withRequestId,
  withRetry,
  withTimeout,
} from "./http/interceptors.js";
import {
  type ApiFailure,
  type ErrorMessages,
  mapApiFailure,
  toHyperError,
} from "./map-api-failure.js";
import { type PaymentMethodList, readPaymentMethodList } from "./readers/payment-method-list.js";
import type { ContractReporter } from "./readers/tolerant.js";

/**
 * The backend, as the session engine sees it: domain types in, domain types out (doc 28 §2).
 * A v2 backend is another implementation of this interface.
 */
interface PaymentsGateway {
  /** E1: payment summary and enabled payment methods. */
  loadPaymentMethodList(): Promise<Result<PaymentMethodList, ApiFailure>>;
}

interface PaymentsGatewayConfig {
  readonly baseUrl: string;
  readonly publishableKey: string;
  readonly credential: Credential;
  readonly client: ClientInfo;
  readonly ports: { readonly http: HttpPort; readonly clock: ClockPort };
  readonly nextId: () => string;
  readonly messages: ErrorMessages;
  readonly reportContract: ContractReporter;
  /** A response proved a capability missing (reported once per capability). */
  readonly onCapabilityMissing: (name: CapabilityName, backendVersion: string | undefined) => void;
}

/** v1 gateway over the client endpoints (doc 10 §3). */
export function createV1Gateway(config: PaymentsGatewayConfig): PaymentsGateway {
  const { credential, ports, messages, reportContract } = config;
  const client = createApiClient({
    baseUrl: config.baseUrl,
    http: ports.http,
    // Order: retry wraps timeout, so every attempt gets its own timeout and request id.
    interceptors: [
      withCapabilityProbe(createCapabilityRegistry(), config.onCapabilityMissing),
      withClientHeaders(config.client),
      withAuthorization(credential, config.publishableKey),
      withRetry(ports.clock),
      withTimeout(ports.clock),
      withRequestId(config.nextId),
    ],
  });

  /** Sends, maps failures, and reads a 2xx body with `read`. */
  const call = async <T>(
    send: () => Promise<ApiResponse>,
    read: (body: unknown) => T | undefined,
  ): Promise<Result<T, ApiFailure>> => {
    let response;
    try {
      response = await send();
    } catch (error) {
      if (error instanceof ApiTransportError) return err(mapApiFailure(error, messages));
      throw error;
    }
    if (response.status < 200 || response.status >= 300) {
      return err(mapApiFailure(response, messages));
    }
    const value = read(response.body);
    if (value !== undefined) return ok(value);
    const { requestId } = response;
    return err({
      kind: "error",
      error: toHyperError("api_unexpected_response", messages, { requestId }),
    });
  };

  return {
    loadPaymentMethodList() {
      return call(
        () =>
          client.send("paymentMethodList", { pathParams: { payment_id: credential.paymentId } }),
        (body) => readPaymentMethodList(body, reportContract),
      );
    },
  };
}
