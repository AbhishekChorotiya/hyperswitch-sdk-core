import type {
  ClientPaymentMethodsListNotInSpec,
  ClientPaymentMethodsListWire,
  ErrorResponseNotInSpec,
  ErrorResponseWire,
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

/** Error envelope (doc 10 §7). */
export type ErrorResponseCheck = Expect<
  CheckSchema<
    { error: SpecSchemas["GenericErrorResponseOpenApi"] },
    ErrorResponseWire,
    ErrorResponseNotInSpec
  >
>;
