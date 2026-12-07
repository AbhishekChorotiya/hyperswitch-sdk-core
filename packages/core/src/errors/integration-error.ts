import type { IntegrationErrorCode } from "./codes.js";

const DOCS_URL = "https://docs.hyperswitch.io/sdk/errors";
const BRAND = Symbol.for("hyperswitch.IntegrationError");

/** Mistake in the merchant's integration. Thrown (sync) or rejected (async), never returned (doc 14 §1). */
export class IntegrationError extends Error {
  /** Always `"IntegrationError"`. */
  override readonly name = "IntegrationError";
  /** Stable code of the integration mistake. */
  readonly code: IntegrationErrorCode;
  /** Link to the documentation of this code. */
  readonly docsUrl: string;

  constructor(code: IntegrationErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.code = code;
    this.docsUrl = `${DOCS_URL}#${code}`;
    Object.defineProperty(this, BRAND, { value: true });
  }

  /**
   * `hyper.js` (CDN) and `@hyperswitch/hyper-js` (npm) each bundle this class, so `instanceof`
   * checks a global brand instead of the prototype chain.
   */
  static override [Symbol.hasInstance](value: unknown): boolean {
    return typeof value === "object" && value !== null && BRAND in value;
  }
}
