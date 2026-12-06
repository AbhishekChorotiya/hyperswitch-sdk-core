import type { PaymentStatus } from "./payment-status.js";

/** What the customer is doing, derived from `payment_type`, mandate and `setup_future_usage`. */
export type PaymentKind = "payment" | "setup" | "payment-and-save" | "recurring";

/** Read-only payment data from the server (doc 07 §5.2). Public: no prefill, no credential. */
export interface PaymentSummary {
  readonly id: string;
  /** `undefined` when the backend sent a status this SDK does not know yet. */
  readonly status: PaymentStatus | undefined;
  /** Minor units. */
  readonly amount: number;
  /** ISO 4217. */
  readonly currency: string | undefined;
  readonly merchantName?: string;
  readonly kind: PaymentKind;
  /** Server default return URL. */
  readonly returnUrl?: string;
  /** ISO 8601. */
  readonly expiresAt?: string;
}

/**
 * A payment method the merchant enabled for this payment (doc 07 §5.1).
 * `credit` and `debit` are merged into `card` (doc 07 §5.1).
 */
export interface AvailablePaymentMethod {
  readonly type: string;
  readonly category: string;
  readonly cardNetworks?: readonly string[];
  readonly banks?: readonly string[];
  readonly canSave: "yes" | "some-connectors" | "no";
  readonly experience: readonly string[];
}
