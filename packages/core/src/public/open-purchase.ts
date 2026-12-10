// Public types for the OpenPurchase() entry point.
import type { PaymentSession, PaymentSessionOptions } from "./payment-session.js";

/** Page-level options: the same for every payment on the page. */
export interface OpenPurchaseOptions {
  /** Default UI language (BCP 47), or `'auto'` to follow the browser. */
  readonly locale?: string;
  /** API origin; must be one of the SDK build's origins. Defaults from the key's environment. */
  readonly apiBaseUrl?: string;
}

/** Entry point of the SDK, created by `OpenPurchase(publishableKey, options)`. */
export interface OpenPurchase {
  /** Version of the loaded `openpurchase.js`. */
  readonly version: string;
  /**
   * Starts a session for one payment.
   * @throws IntegrationError (rejects) for a malformed or mismatched credential
   */
  initPaymentSession(options: PaymentSessionOptions): Promise<PaymentSession>;
}

/**
 * `window.OpenPurchase`. Synchronous and cheap: validates its input and starts connecting.
 * @throws IntegrationError `invalid_publishable_key`, `invalid_option` or `insecure_context`
 */
export type OpenPurchaseFactory = (
  publishableKey: string,
  options?: OpenPurchaseOptions,
) => OpenPurchase;
