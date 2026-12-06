import type { SessionState } from "../public/payment-session.js";

/**
 * Public state of a session, mirrored to the loader on every change (doc 06).
 * SECURITY: contains no credential, card data or server prefill; it crosses to the host page.
 */
export interface SessionSnapshot {
  readonly id: string;
  readonly state: SessionState;
}
