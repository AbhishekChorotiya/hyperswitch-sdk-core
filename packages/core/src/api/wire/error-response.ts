/**
 * Backend error envelope (doc 10 §7). Hand-written; `@hyperswitch/wire` checks `error` against
 * the spec's `GenericErrorResponseOpenApi`.
 */
export interface ErrorResponseWire {
  readonly error: ErrorDetailsWire;
}

export interface ErrorDetailsWire {
  readonly code: string;
  /** Sent by every error except JSON body parse errors, which send `error_type`. */
  readonly type?: string | null | undefined;
  readonly error_type?: string | null | undefined;
  readonly message?: string | null | undefined;
}

/** Fields above that the pinned spec does not list; format as in `ClientPaymentMethodsListNotInSpec`. */
export type ErrorResponseNotInSpec =
  // Spec gap: the OpenAPI type only lists `error_type`, real responses use `type`.
  "error.type";
