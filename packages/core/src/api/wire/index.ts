// Hand-written backend wire types (`snake_case`, suffix `Wire`): the fields the SDK reads and
// sends (doc 28 §3). Only `src/api` uses them. `@hyperswitch/wire` checks them against the
// pinned backend OpenAPI spec.
export type {
  ClientPaymentMethodsListNotInSpec,
  ClientPaymentMethodsListWire,
  PaymentMethodListIntentDataWire,
  ResponsePaymentMethodsEnabledForClientWire,
} from "./client-payment-methods-list.js";
export type {
  ErrorDetailsWire,
  ErrorResponseNotInSpec,
  ErrorResponseWire,
} from "./error-response.js";
export type {
  PaymentsConfirmRequestWire,
  PaymentsResponseNotInSpec,
  PaymentsResponseWire,
} from "./payments.js";
