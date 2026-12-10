// The OpenPurchaseError shape: an expected failure returned as data.
import type { OpenPurchaseErrorCode, OpenPurchaseErrorType } from "./codes.js";

/** Expected failure (decline, validation problem, expiry). Returned as data, never thrown. */
export interface OpenPurchaseError {
  /** Broad category, for choosing how to react. */
  readonly type: OpenPurchaseErrorType;
  /** Stable; switch on this, never on `message`. */
  readonly code: OpenPurchaseErrorCode;
  /** Localized, customer-safe text. */
  readonly message: string;
  /** Field that failed validation. */
  readonly field?: string;
  /** Backend `unified_code`. */
  readonly declineCode?: string;
  /** Backend error code, e.g. `IR_08`. */
  readonly backendCode?: string;
  /** `X-Request-Id` of the failing call. */
  readonly requestId?: string;
  /** True when the same action can succeed if tried again. */
  readonly isRetryable: boolean;
}
