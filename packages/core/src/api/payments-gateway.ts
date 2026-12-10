// The v1 PaymentsGateway: calls the client endpoints and returns domain types.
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
  toOpenPurchaseError,
} from "./map-api-failure.js";
import { type PaymentUpdate, readPayment } from "./readers/payment.js";
import { type PaymentMethodList, readPaymentMethodList } from "./readers/payment-method-list.js";
import type { ContractReporter } from "./readers/tolerant.js";

export interface PaymentsGateway {
  loadPaymentMethodList(): Promise<Result<PaymentMethodList, ApiFailure>>;
  // Never retried: a lost response is reconciled with retrievePayment instead.
  confirmCard(input: CardConfirmInput): Promise<Result<PaymentUpdate, ApiFailure>>;
  retrievePayment(options: { forceSync: boolean }): Promise<Result<PaymentUpdate, ApiFailure>>;
}

interface PaymentsGatewayConfig extends ApiClientConfig {
  readonly messages: ErrorMessages;
  readonly reportContract: ContractReporter;
}

export function createV1Gateway(config: PaymentsGatewayConfig): PaymentsGateway {
  const { credential, messages, reportContract } = config;
  const client = createApiClient(config);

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
      error: toOpenPurchaseError("api_unexpected_response", messages, { requestId }),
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
