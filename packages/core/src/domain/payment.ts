import type { PaymentStatus } from "./payment-status.js";

/** What the customer is doing, derived from `payment_type`, mandate and `setup_future_usage`. */
export type PaymentKind = "payment" | "setup" | "payment-and-save" | "recurring";

/** Read-only payment data from the server (doc 07 §5.2). Public: no prefill, no credential. */
export interface PaymentSummary {
  /** Payment id (`pay_…`). */
  readonly id: string;
  /** A status newer than this SDK reads as `processing` (doc 28 §3). */
  readonly status: PaymentStatus;
  /** Minor units. */
  readonly amount: number;
  /** ISO 4217. */
  readonly currency?: string;
  /** Merchant name from the business profile, for display. */
  readonly merchantName?: string;
  /** What the customer is doing: paying, saving a method, or both. */
  readonly kind: PaymentKind;
  /** Server default return URL. */
  readonly returnUrl?: string;
  /** ISO 8601. */
  readonly expiresAt?: string;
}

/** How a payment method completes (doc 07 §5.1). */
export type PaymentExperience =
  "redirect" | "sdk" | "qr" | "one-click" | "wait-screen" | "payment-app";

/**
 * A payment method the merchant enabled for this payment (doc 07 §5.1).
 * `credit` and `debit` are merged into `card`.
 */
export interface AvailablePaymentMethod {
  /** Backend `payment_method_type`, except `card` for credit and debit. */
  readonly type: string;
  /** Backend `payment_method`: `card`, `wallet`, `bank_redirect`, … */
  readonly category: string;
  /** Backend card network names (`Visa`, `AmericanExpress`, …) until brand mapping (doc 13). */
  readonly cardNetworks?: readonly string[];
  /** Backend bank codes (`ing`, `abn_amro`, …) until bank display names (doc 24). */
  readonly banks?: readonly string[];
  /** Whether the method can be saved for later: on every connector, some of them, or none. */
  readonly saveSupport: "yes" | "some-connectors" | "no";
  /** How the method completes; one method can offer several (doc 07 §5.1). */
  readonly experience: readonly PaymentExperience[];
}
