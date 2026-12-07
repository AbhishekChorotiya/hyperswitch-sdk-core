import type { HyperErrorCode, HyperErrorType } from "./codes.js";

/**
 * Expected failure (decline, validation problem, expiry). Returned as data, never thrown.
 * A plain object, safe to serialize and to show to the customer (doc 14 §2).
 */
export interface HyperError {
  /** Broad category, for choosing how to react (doc 14 §2). */
  readonly type: HyperErrorType;
  /** Stable code; switch on it, never on `message`. */
  readonly code: HyperErrorCode;
  /** Localized, customer-safe text. */
  readonly message: string;
  /** Field that failed validation (`FieldId` or `SecurePart`). */
  readonly field?: string;
  /** Backend `unified_code`. */
  readonly declineCode?: string;
  /** Backend error code, for example `IR_08` or `CE_01`. */
  readonly backendCode?: string;
  /** `X-Request-Id` of the failing call. */
  readonly requestId?: string;
  /** True when the same action can succeed if tried again. */
  readonly isRetryable: boolean;
}
