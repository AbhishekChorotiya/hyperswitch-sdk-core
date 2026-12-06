import type { AvailablePaymentMethod, PaymentSummary } from "../domain/payment.js";

/** Lifecycle state of a session (doc 07 §5.1). */
export type SessionState = "ready" | "busy" | "completed" | "expired" | "destroyed";

/** Options of `hyper.initPaymentSession()` (doc 07 §5.2). */
export interface PaymentSessionOptions {
  /** The payment's `client_secret`. Pass exactly one of `clientSecret` and `sdkAuthorization`. */
  readonly clientSecret?: string;
  /** SDK authorization token created by the merchant server. */
  readonly sdkAuthorization?: string;
  /** Who renders next-action screens such as QR codes. Default `'sdk'`. */
  readonly nextActionUi?: "sdk" | "merchant";
  /** Aborts loading; `initPaymentSession` then rejects with the abort reason. */
  readonly signal?: AbortSignal;
}

/**
 * One payment, with or without UI. Property reads are synchronous snapshots.
 *
 * `hyper.initPaymentSession()` resolves once the payment is loaded. It rejects with
 * `IntegrationError` for a bad credential, and with a `HyperError` (check with `isHyperError`)
 * when the network or server failed after retries. An expired session resolves with
 * `state: 'expired'`.
 */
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
