// Runtime type guard for OpError.
import { OP_ERROR_TYPES, type OpErrorCode } from "./codes.js";
import type { OpError } from "./op-error.js";

/** True for a `OpError`, to tell it apart from an `IntegrationError` in a `catch`. */
export function isOpError(value: unknown): value is OpError {
  if (typeof value !== "object" || value === null || value instanceof Error) return false;
  const { code, type, message } = value as Partial<Record<keyof OpError, unknown>>;
  return (
    typeof code === "string" &&
    Object.hasOwn(OP_ERROR_TYPES, code) &&
    type === OP_ERROR_TYPES[code as OpErrorCode] &&
    typeof message === "string"
  );
}
