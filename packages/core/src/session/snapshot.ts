import type { AvailablePaymentMethod, PaymentSummary } from "../domain/index.js";
import type { SessionState } from "../public/index.js";

/**
 * Public state of a session, mirrored to the loader on every change (doc 06).
 * SECURITY: contains no credential, card data or server prefill; it crosses to the host page.
 */
export interface SessionSnapshot {
  readonly id: string;
  readonly state: SessionState;
  readonly payment: PaymentSummary;
  readonly paymentMethods: readonly AvailablePaymentMethod[];
}
