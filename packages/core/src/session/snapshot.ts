// SessionSnapshot: the public state mirrored to the loader.
import type { AvailablePaymentMethod, PaymentSummary } from "../domain/index.js";
import type { SessionState } from "../public/index.js";

// SECURITY: no credential, card data or server prefill — this crosses to the host page.
export interface SessionSnapshot {
  readonly id: string;
  readonly state: SessionState;
  readonly payment: PaymentSummary;
  readonly paymentMethods: readonly AvailablePaymentMethod[];
}
