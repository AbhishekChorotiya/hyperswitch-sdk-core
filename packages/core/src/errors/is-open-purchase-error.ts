// Runtime type guard for OpenPurchaseError.
import { HYPER_ERROR_TYPES, type OpenPurchaseErrorCode } from "./codes.js";
import type { OpenPurchaseError } from "./open-purchase-error.js";

/** True for a `OpenPurchaseError`, to tell it apart from an `IntegrationError` in a `catch`. */
export function isOpenPurchaseError(value: unknown): value is OpenPurchaseError {
  if (typeof value !== "object" || value === null || value instanceof Error) return false;
  const { code, type, message } = value as Partial<Record<keyof OpenPurchaseError, unknown>>;
  return (
    typeof code === "string" &&
    Object.hasOwn(HYPER_ERROR_TYPES, code) &&
    type === HYPER_ERROR_TYPES[code as OpenPurchaseErrorCode] &&
    typeof message === "string"
  );
}
