// Checks the SDK's wire response types against the pinned backend spec, one check per type.
import type {
  ClientPaymentMethodsListNotInSpec,
  ClientPaymentMethodsListWire,
  ErrorResponseNotInSpec,
  ErrorResponseWire,
  PaymentsResponseNotInSpec,
  PaymentsResponseWire,
} from "@openpurchase/core/api";

import type { CheckSchema, Expect } from "../compare.js";
import type { SpecResponse, SpecSchemas } from "../spec.js";

export type ClientPaymentMethodsListCheck = Expect<
  CheckSchema<
    SpecResponse<"/payments/{payment_id}/client", "get">,
    ClientPaymentMethodsListWire,
    ClientPaymentMethodsListNotInSpec
  >
>;

// Checked against E5's PaymentsResponse: the backend returns it for confirm too, and E4's type is a documentation subset of it.
export type PaymentsResponseCheck = Expect<
  CheckSchema<
    SpecResponse<"/payments/{payment_id}", "get">,
    PaymentsResponseWire,
    PaymentsResponseNotInSpec
  >
>;

export type ErrorResponseCheck = Expect<
  CheckSchema<
    { error: SpecSchemas["GenericErrorResponseOpenApi"] },
    ErrorResponseWire,
    ErrorResponseNotInSpec
  >
>;
