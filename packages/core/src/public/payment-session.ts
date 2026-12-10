// Public types for a payment session.
import type { AvailablePaymentMethod, PaymentSummary } from "../domain/index.js";

/** Lifecycle state of a session. */
export type SessionState = "ready" | "busy" | "completed" | "expired" | "destroyed";

/** Options of `openPurchase.initPaymentSession()`. */
export interface PaymentSessionOptions {
  /** The payment's `client_secret`. Pass exactly one of `clientSecret` and `sdkAuthorization`. */
  readonly clientSecret?: string;
  /** SDK authorization token created by the merchant server. */
  readonly sdkAuthorization?: string;
  /** Aborts loading; `initPaymentSession` then rejects with the abort reason. */
  readonly signal?: AbortSignal;
}

/** One payment, with or without UI. Property reads are synchronous snapshots. */
export interface PaymentSession {
  /** Payment id. */
  readonly id: string;
  /** Current lifecycle state. */
  readonly state: SessionState;
  /** Read-only payment data from the server. */
  readonly payment: PaymentSummary;
  /** Payment methods enabled for this payment. */
  readonly paymentMethods: readonly AvailablePaymentMethod[];
  /** Ends the session and removes every frame it created. Safe to call more than once. */
  destroy(): void;
}
