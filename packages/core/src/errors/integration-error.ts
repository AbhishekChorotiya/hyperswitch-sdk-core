import type { IntegrationErrorCode } from "./codes.js";

const DOCS_URL = "https://docs.hyperswitch.io/sdk/errors";

/** Mistake in the merchant's integration. Thrown (sync) or rejected (async), never returned (doc 14 §1). */
export class IntegrationError extends Error {
  override readonly name = "IntegrationError";
  readonly code: IntegrationErrorCode;
  readonly docsUrl: string;

  constructor(code: IntegrationErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.code = code;
    this.docsUrl = `${DOCS_URL}#${code}`;
  }
}
