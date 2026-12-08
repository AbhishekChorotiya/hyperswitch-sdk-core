import { err, ok, type Result } from "../lib/index.js";
import { buildCardConfirmRequest, type CardConfirmInput } from "./card-confirm-request.js";
import {
  type ApiClientConfig,
  type ApiResponse,
  ApiTransportError,
  createApiClient,
} from "./http/api-client.js";
import {
  type ApiFailure,
  type ErrorMessages,
  mapApiFailure,
  toHyperError,
} from "./map-api-failure.js";
import { type PaymentUpdate, readPayment } from "./readers/payment.js";
import { type PaymentMethodList, readPaymentMethodList } from "./readers/payment-method-list.js";
import type { ContractReporter } from "./readers/tolerant.js";

/**
 * The backend, as the session engine sees it: domain types in, domain types out (doc 28 §2).
 * A v2 backend is another implementation of this interface.
 */
export interface PaymentsGateway {
  /** E1: payment summary and enabled payment methods. */
  loadPaymentMethodList(): Promise<Result<PaymentMethodList, ApiFailure>>;
  /** E4 for a new card. Never retried: a lost response is reconciled with `retrievePayment`. */
  confirmCard(input: CardConfirmInput): Promise<Result<PaymentUpdate, ApiFailure>>;
  /** E5. `forceSync` makes the backend ask the connector first (doc 10 §E5). */
  retrievePayment(options: { forceSync: boolean }): Promise<Result<PaymentUpdate, ApiFailure>>;
}

interface PaymentsGatewayConfig extends ApiClientConfig {
  readonly messages: ErrorMessages;
  readonly reportContract: ContractReporter;
}

/** v1 gateway over the client endpoints (doc 10 §3). */
export function createV1Gateway(config: PaymentsGatewayConfig): PaymentsGateway {
  const { credential, messages, reportContract } = config;
  const client = createApiClient(config);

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
        () => client.send("paymentMethodList", { payment_id: credential.paymentId }),
        (body) => readPaymentMethodList(body, reportContract),
      );
    },
    confirmCard(input) {
      return call(
        () =>
          client.send(
            "confirmPayment",
            { payment_id: credential.paymentId },
            {
              body: buildCardConfirmRequest(input, config.client.locale),
              headers: { "X-Payment-Confirm-Source": "sdk" },
            },
          ),
        (body) => readPayment(body, "confirmPayment", reportContract),
      );
    },
    retrievePayment({ forceSync }) {
      return call(
        () =>
          client.send(
            "retrievePayment",
            { payment_id: credential.paymentId },
            { query: { force_sync: String(forceSync) } },
          ),
        (body) => readPayment(body, "retrievePayment", reportContract),
      );
    },
  };
}
