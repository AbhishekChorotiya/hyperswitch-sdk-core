// Runtime type guard for HyperError.
import { HYPER_ERROR_TYPES, type HyperErrorCode } from "./codes.js";
import type { HyperError } from "./hyper-error.js";

/** True for a `HyperError`, to tell it apart from an `IntegrationError` in a `catch`. */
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
