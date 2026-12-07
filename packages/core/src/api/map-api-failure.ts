import type { HyperErrorCode } from "../errors/codes.js";
import { HYPER_ERROR_TYPES } from "../errors/codes.js";
import type { HyperError } from "../errors/hyper-error.js";
import { IntegrationError } from "../errors/integration-error.js";
import type { IntegrationErrorCode } from "../errors/codes.js";
import { ApiTransportError } from "./http/api-client.js";
import type { ApiResponse } from "./http/api-client.js";
import { readBackendErrorCode } from "./readers/api-error.js";

/** What a failed call means for the flow (doc 14 §4). */
export type ApiFailure =
  | { readonly kind: "error"; readonly error: HyperError }
  | { readonly kind: "integration"; readonly error: IntegrationError }
  /** `IR_14`: the payment moved on (for example another tab confirmed it). Retrieve and continue. */
  | { readonly kind: "reconcile"; readonly backendCode: string };

/** Localized, customer-safe text for a code (`error.<code>` in the locale catalog). */
export type ErrorMessages = (code: HyperErrorCode) => string;

type Mapping =
  HyperErrorCode | "reconcile" | { readonly integration: readonly [IntegrationErrorCode, string] };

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
  IR_39: "payment_method_unavailable",
};

/** Builds a customer-safe {@link HyperError}. */
export function toHyperError(
  code: HyperErrorCode,
  messages: ErrorMessages,
  extra: { isRetryable?: boolean; backendCode?: string; requestId?: string | undefined } = {},
): HyperError {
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

/**
 * Maps a non-2xx response, or a transport failure, to what the flow should do (doc 14 §4).
 * Backend `message` text is never shown: it is not translated and may contain internal detail.
 */
export function mapApiFailure(
  failure: ApiResponse | ApiTransportError,
  messages: ErrorMessages,
): ApiFailure {
  const hyper = (code: HyperErrorCode, extra?: Parameters<typeof toHyperError>[2]): ApiFailure => ({
    kind: "error",
    error: toHyperError(code, messages, extra),
  });

  if (failure instanceof ApiTransportError) {
    return hyper(failure.reason === "timeout" ? "network_timeout" : "network_offline", {
      isRetryable: true,
    });
  }

  const { status, requestId } = failure;
  if (status >= 500) return hyper("internal_error", { isRetryable: true, requestId });
  const code = readBackendErrorCode(failure.body);
  if (code === undefined) return hyper("api_unexpected_response", { requestId });

  const mapped = Object.hasOwn(BY_BACKEND_CODE, code) ? BY_BACKEND_CODE[code] : undefined;
  if (mapped === "reconcile") return { kind: "reconcile", backendCode: code };
  if (typeof mapped === "object") {
    const [integrationCode, message] = mapped.integration;
    return { kind: "integration", error: new IntegrationError(integrationCode, message) };
  }
  if (mapped !== undefined) return hyper(mapped, { backendCode: code, requestId });
  // Connector errors, and codes newer than this SDK (doc 28 §3).
  if (code.startsWith("CE_")) return hyper("payment_failed", { backendCode: code, requestId });
  return hyper("api_unexpected_response", { backendCode: code, requestId });
}
