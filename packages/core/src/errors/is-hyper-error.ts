import { HYPER_ERROR_TYPES } from "./codes.js";
import type { HyperErrorCode } from "./codes.js";
import type { HyperError } from "./hyper-error.js";

/**
 * True for a {@link HyperError}. `initPaymentSession()` rejects with one when the network or
 * server failed, so a `catch` can tell it apart from an `IntegrationError`.
 */
export function isHyperError(value: unknown): value is HyperError {
  if (typeof value !== "object" || value === null || value instanceof Error) return false;
  const { code, type, message } = value as Partial<Record<keyof HyperError, unknown>>;
  return (
    typeof code === "string" &&
    Object.hasOwn(HYPER_ERROR_TYPES, code) &&
    type === HYPER_ERROR_TYPES[code as HyperErrorCode] &&
    typeof message === "string"
  );
}
