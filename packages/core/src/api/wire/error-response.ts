/**
 * Backend error envelope (doc 10 §7). Hand-written; `@hyperswitch/wire` checks `error` against
 * the spec's `GenericErrorResponseOpenApi`.
 */
export interface ErrorResponseWire {
  readonly error: ErrorDetailsWire;
}

export interface ErrorDetailsWire {
  readonly code: string;
}

/** Fields above that the pinned spec does not list; format as in `ClientPaymentMethodsListNotInSpec`. */
export type ErrorResponseNotInSpec = never;
