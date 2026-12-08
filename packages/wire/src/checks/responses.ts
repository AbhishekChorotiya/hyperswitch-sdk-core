import type {
  ClientPaymentMethodsListNotInSpec,
  ClientPaymentMethodsListWire,
  ErrorResponseNotInSpec,
  ErrorResponseWire,
  PaymentsResponseNotInSpec,
  PaymentsResponseWire,
} from "@hyperswitch/core/api";

import type { CheckSchema, Expect } from "../compare.js";
import type { SpecResponse, SpecSchemas } from "../spec.js";

// One check per wire type the SDK reads or sends (doc 28 §3).

/** E1 */
export type ClientPaymentMethodsListCheck = Expect<
  CheckSchema<
    SpecResponse<"/payments/{payment_id}/client", "get">,
    ClientPaymentMethodsListWire,
    ClientPaymentMethodsListNotInSpec
  >
>;

/**
 * E4 and E5. Checked against E5's `PaymentsResponse`: the backend returns it for confirm too,
 * and the spec's E4 type (`PaymentsCreateResponseOpenApi`) is a documentation subset of it.
 */
export type PaymentsResponseCheck = Expect<
  CheckSchema<
    SpecResponse<"/payments/{payment_id}", "get">,
    PaymentsResponseWire,
    PaymentsResponseNotInSpec
  >
>;

/** Error envelope (doc 10 §7). */
export type ErrorResponseCheck = Expect<
  CheckSchema<
    { error: SpecSchemas["GenericErrorResponseOpenApi"] },
    ErrorResponseWire,
    ErrorResponseNotInSpec
  >
>;
