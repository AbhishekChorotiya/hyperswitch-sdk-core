import type { Result } from "../lib/result.js";
import type { Sensitive } from "../lib/sensitive.js";

/** A card part that only secure inputs may hold (doc 25 §4.1). */
export type SecurePart = "cardNumber" | "cardExpiry" | "cardCvc" | "cardholderName";

/** Collected card parts. Sensitive: they never leave the engine except in the confirm request. */
export interface SecureParts {
  readonly cardNumber?: string;
  readonly expiryMonth?: string;
  readonly expiryYear?: string;
  readonly cardCvc?: string;
  readonly cardholderName?: string;
}

/** Why collection failed, per part: incomplete or invalid input the customer must fix. */
export type FieldErrors = Readonly<Partial<Record<SecurePart, string>>>;

/**
 * Card data source for the engine (doc 25 §4.1). Web: secure field iframes over sibling links;
 * React Native: native secure inputs.
 *
 * SECURITY: there is deliberately no implementation that accepts raw strings from the merchant
 * (ADR-009).
 */
export interface SecureInputProvider {
  collect(request: {
    readonly flowId: string;
    readonly parts: readonly SecurePart[];
    readonly signal: AbortSignal;
  }): Promise<Result<Sensitive<SecureParts>, FieldErrors>>;
}
