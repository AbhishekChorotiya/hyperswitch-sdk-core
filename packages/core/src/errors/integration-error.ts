// IntegrationError: thrown for mistakes in the merchant's integration.
import type { IntegrationErrorCode } from "./codes.js";

const DOCS_URL = "https://docs.hyperswitch.io/sdk/errors";
const BRAND = Symbol.for("openpurchase.IntegrationError");

/** Mistake in the merchant's integration. Thrown (sync) or rejected (async), never returned. */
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

  /** Checks a global brand, not the prototype chain, since the CDN and npm builds each bundle this class. */
  static override [Symbol.hasInstance](value: unknown): boolean {
    return typeof value === "object" && value !== null && BRAND in value;
  }
}
