// Maps a failed API call to what the flow should do next.
import {
  HYPER_ERROR_TYPES,
  type OpenPurchaseError,
  type OpenPurchaseErrorCode,
  IntegrationError,
  type IntegrationErrorCode,
} from "../errors/index.js";
import { type ApiResponse, ApiTransportError } from "./http/api-client.js";
import { readBackendErrorCode } from "./readers/api-error.js";

export type ApiFailure =
  | { readonly kind: "error"; readonly error: OpenPurchaseError }
  | { readonly kind: "integration"; readonly error: IntegrationError }
  // reconcile: the payment moved on elsewhere (e.g. another tab confirmed it); retrieve and continue.
  | { readonly kind: "reconcile"; readonly backendCode: string };

export type ErrorMessages = (code: OpenPurchaseErrorCode) => string;

type Mapping =
  | OpenPurchaseErrorCode
  | "reconcile"
  | { readonly integration: readonly [IntegrationErrorCode, string] };

const BY_BACKEND_CODE: Readonly<Record<string, Mapping>> = {
  IR_01: {
    integration: [
      "invalid_publishable_key",
      "The publishable key was rejected by the server. Check that it belongs to this environment.",
    ],
  },
  IR_09: {
    integration: ["invalid_credential", "The client secret does not belong to this payment."],
  },
  HE_02: { integration: ["invalid_credential", "The payment for this credential was not found."] },
  IR_04: "internal_error",
  IR_05: "internal_error",
  IR_06: "internal_error",
  IR_07: "internal_error",
  IR_08: "session_expired",
  IR_52: "session_expired",
  IR_14: "reconcile",
  // Confirm on a payment that already moved on (`PreconditionFailed`, payment_confirm.rs).
  IR_16: "reconcile",
  IR_39: "payment_method_unavailable",
};

export function toOpenPurchaseError(
  code: OpenPurchaseErrorCode,
  messages: ErrorMessages,
  extra: { isRetryable?: boolean; backendCode?: string; requestId?: string | undefined } = {},
): OpenPurchaseError {
  const { isRetryable = false, backendCode, requestId } = extra;
  return {
    type: HYPER_ERROR_TYPES[code],
    code,
    message: messages(code),
    isRetryable,
    ...(backendCode !== undefined && { backendCode }),
    ...(requestId !== undefined && { requestId }),
  };
}

// Backend `message` text is never shown: it is not translated and may contain internal detail.
export function mapApiFailure(
  failure: ApiResponse | ApiTransportError,
  messages: ErrorMessages,
): ApiFailure {
  const asError = (
    code: OpenPurchaseErrorCode,
    extra?: Parameters<typeof toOpenPurchaseError>[2],
  ): ApiFailure => ({
    kind: "error",
    error: toOpenPurchaseError(code, messages, extra),
  });

  if (failure instanceof ApiTransportError) {
    return asError(failure.reason === "timeout" ? "network_timeout" : "network_offline", {
      isRetryable: true,
    });
  }

  const { status, requestId } = failure;
  if (status >= 500) return asError("internal_error", { isRetryable: true, requestId });
  const code = readBackendErrorCode(failure.body);
  if (code === undefined) return asError("api_unexpected_response", { requestId });

  const mapped = Object.hasOwn(BY_BACKEND_CODE, code) ? BY_BACKEND_CODE[code] : undefined;
  if (mapped === "reconcile") return { kind: "reconcile", backendCode: code };
  if (typeof mapped === "object") {
    const [integrationCode, message] = mapped.integration;
    return { kind: "integration", error: new IntegrationError(integrationCode, message) };
  }
  if (mapped !== undefined) return asError(mapped, { backendCode: code, requestId });
  // Connector errors, and codes newer than this SDK.
  if (code.startsWith("CE_")) return asError("payment_failed", { backendCode: code, requestId });
  return asError("api_unexpected_response", { backendCode: code, requestId });
}
