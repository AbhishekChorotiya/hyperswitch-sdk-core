import type { HyperErrorCode, HyperErrorType } from "./codes.js";

/**
 * Expected failure (decline, validation problem, expiry). Returned as data, never thrown.
 * A plain object, safe to serialize and to show to the customer (doc 14 §2).
 */
export interface HyperError {
  readonly type: HyperErrorType;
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
  readonly retryable: boolean;
}
