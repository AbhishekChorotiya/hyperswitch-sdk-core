// Backend wire types (`snake_case`), generated from the pinned backend OpenAPI spec
// (`backend.json`). Only `@hyperswitch/core/api` may import this package (doc 28 §2).
import type { components, paths } from "./generated/v1.js";

export type { components, operations, paths } from "./generated/v1.js";

type Schemas = components["schemas"];

/** HTTP methods used by the client endpoints. */
export type WireMethod = "get" | "post";

/** Paths of the v1 spec that support `Method`. */
export type WirePath<Method extends WireMethod> = {
  [Path in keyof paths]: paths[Path][Method] extends undefined ? never : Path;
}[keyof paths];

/** Operation object of `Method Path`. */
export type WireOperation<Path extends keyof paths, Method extends WireMethod> = NonNullable<
  paths[Path][Method]
>;

/** JSON body of the 200 response of `Method Path`. */
export type WireResponse<Path extends keyof paths, Method extends WireMethod> =
  WireOperation<Path, Method> extends {
    responses: { 200: { content: { "application/json": infer Body } } };
  }
    ? Body
    : never;

/** JSON request body of `Method Path`. */
export type WireRequestBody<Path extends keyof paths, Method extends WireMethod> =
  WireOperation<Path, Method> extends {
    requestBody?: { content: { "application/json": infer Body } };
  }
    ? Body
    : never;

/** Path and query parameters of `Method Path`. */
export type WireParameters<Path extends keyof paths, Method extends WireMethod> =
  WireOperation<Path, Method> extends { parameters: infer Parameters } ? Parameters : never;

// Named schemas the SDK reads or writes. Add one line per schema the SDK starts to use.
export type ClientPaymentMethodsListWire = Schemas["ClientPaymentMethodsListResponse"];
export type PaymentsResponseWire = Schemas["PaymentsResponse"];
export type PaymentsConfirmRequestWire = Schemas["PaymentsConfirmRequest"];
export type IntentStatusWire = Schemas["IntentStatus"];
export type PaymentMethodWire = Schemas["PaymentMethod"];
export type PaymentMethodTypeWire = Schemas["PaymentMethodType"];
export type CardNetworkWire = Schemas["CardNetwork"];
export type CurrencyWire = Schemas["Currency"];
export type GenericErrorResponseWire = Schemas["GenericErrorResponseOpenApi"];
