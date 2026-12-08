import type { PaymentSession, PaymentSessionOptions } from "./payment-session.js";

/**
 * Page-level options: the same for every payment on the page (doc 07 §4). `profileId`,
 * `logLevel` and `allowedAppSchemes` are added with the features that use them (doc 22).
 */
export interface HyperOptions {
  /** Default UI language (BCP 47), or `'auto'` to follow the browser. */
  readonly locale?: string;
  /**
   * API origin. Must be one of the SDK build's API origins (`HS_API_ORIGINS`), so a self-hosted
   * backend needs its own SDK build. Defaults from the publishable key's environment.
   */
  readonly apiBaseUrl?: string;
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
