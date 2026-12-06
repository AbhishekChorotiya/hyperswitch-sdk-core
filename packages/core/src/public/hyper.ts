import type { PaymentSession, PaymentSessionOptions } from "./payment-session.js";

/** Page-level options: the same for every payment on the page (doc 07 §4). */
export interface HyperOptions {
  /** Business profile. Required for v2 sessions. */
  readonly profileId?: string;
  /** Default UI language (BCP 47), or `'auto'` to follow the browser. */
  readonly locale?: string;
  /** Self-hosted backend origin (https). Defaults from the publishable key's environment. */
  readonly apiBaseUrl?: string;
  /** Merchant console verbosity. Never affects data sent to Hyperswitch. */
  readonly logLevel?: "silent" | "error" | "warn" | "info" | "debug";
  /** Custom URL schemes allowed as `returnUrl` (in-app webviews), for example `['myapp']`. */
  readonly allowedAppSchemes?: readonly string[];
}

/** Entry point of the SDK, created by `Hyper(publishableKey, options)`. */
export interface Hyper {
  /** Version of the loaded `hyper.js`. */
  readonly version: string;
  /**
   * Starts a session for one payment.
   * @throws IntegrationError (rejects) for a malformed or mismatched credential
   */
  initPaymentSession(options: PaymentSessionOptions): Promise<PaymentSession>;
}

/**
 * `window.Hyper`. Synchronous and cheap: validates its input and starts connecting.
 * @throws IntegrationError `invalid_publishable_key`, `invalid_option` or `insecure_context`
 */
export type HyperFactory = (publishableKey: string, options?: HyperOptions) => Hyper;
