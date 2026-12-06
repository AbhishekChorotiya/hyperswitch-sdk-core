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
  readonly signal?: AbortSignal;
}

/** One payment, with or without UI. Property reads are synchronous snapshots. */
export interface PaymentSession {
  /** Payment id. */
  readonly id: string;
  readonly state: SessionState;
  /** Ends the session and removes every frame it created. Safe to call more than once. */
  destroy(): void;
}
