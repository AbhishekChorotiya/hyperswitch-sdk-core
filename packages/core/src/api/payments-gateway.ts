import { err, ok } from "../lib/result.js";
import type { Result } from "../lib/result.js";
import type { ClockPort } from "../ports/clock.js";
import type { HttpPort } from "../ports/http.js";
import { createCapabilityRegistry } from "./capabilities.js";
import type { CapabilityName, CapabilityRegistry } from "./capabilities.js";
import type { Credential } from "./credential.js";
import { ApiTransportError, createApiClient } from "./http/api-client.js";
import type { ApiResponse, Interceptor } from "./http/api-client.js";
import {
  authorization,
  capabilityProbe,
  clientHeaders,
  requestId,
  retry,
  timeout,
} from "./http/interceptors.js";
import { mapApiFailure } from "./map-api-error.js";
import type { ApiFailure, ErrorMessages } from "./map-api-error.js";
import { readPaymentMethodList } from "./readers/payment-method-list.js";
import type { PaymentMethodList } from "./readers/payment-method-list.js";
import type { ContractReporter } from "./readers/tolerant.js";

/**
 * The backend, as the session engine sees it: domain types in, domain types out (doc 28 §2).
 * A v2 backend is another implementation of this interface.
 */
export interface PaymentsGateway {
  /** What this backend supports, learned from its responses (doc 28 §5). */
  readonly capabilities: CapabilityRegistry;
  /** E1: payment summary and enabled payment methods. */
  loadPaymentMethodList(options?: {
    signal?: AbortSignal;
  }): Promise<Result<PaymentMethodList, ApiFailure>>;
}

export interface PaymentsGatewayConfig {
  readonly baseUrl: string;
  readonly publishableKey: string;
  readonly credential: Credential;
  readonly client: Parameters<typeof clientHeaders>[0];
  readonly ports: { readonly http: HttpPort; readonly clock: ClockPort };
  readonly nextId: () => string;
  readonly messages: ErrorMessages;
  readonly reportContract: ContractReporter;
  /** A capability turned out to be missing; the gateway uses its fallback. */
  readonly onCapabilityMissing?: (name: CapabilityName) => void;
  /** Extra interceptors, for example telemetry; they run after the standard ones. */
  readonly interceptors?: readonly Interceptor[];
}

/** v1 gateway over the client endpoints (doc 10 §3). */
export function createV1Gateway(config: PaymentsGatewayConfig): PaymentsGateway {
  const { credential, ports, messages, reportContract } = config;
  const capabilities = createCapabilityRegistry();
  const client = createApiClient({
    baseUrl: config.baseUrl,
    http: ports.http,
    // Order: retry wraps timeout, so every attempt gets its own timeout and request id.
    interceptors: [
      capabilityProbe(capabilities, config.onCapabilityMissing ?? (() => undefined)),
      clientHeaders(config.client),
      authorization(credential, config.publishableKey),
      retry(ports.clock),
      timeout(ports.clock),
      requestId(config.nextId),
      ...(config.interceptors ?? []),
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
    return value === undefined
      ? err(mapApiFailure({ ...response, body: undefined, status: 200 }, messages))
      : ok(value);
  };

  return {
    capabilities,
    loadPaymentMethodList({ signal } = {}) {
      return call(
        () =>
          client.send("paymentMethodList", {
            pathParams: { payment_id: credential.paymentId },
            ...(signal && { signal }),
          }),
        (body) => readPaymentMethodList(body, reportContract),
      );
    },
  };
}
