// Barrel: re-exports the api folder's types and functions, used by session and @hyperswitch/wire.
export { ENDPOINTS } from "./http/endpoints.js";
export type { EndpointsNotInSpec } from "./http/endpoints.js";
export { CONTRACT } from "./contract.js";
// For the spec check in `@hyperswitch/wire` only; nothing outside `src/api` reads wire types.
export type * from "./wire/index.js";
export { type CredentialInput, parseCredential } from "./credential.js";
export { createV1Gateway, type PaymentsGateway } from "./payments-gateway.js";
export type { PaymentUpdate } from "./readers/payment.js";
export type { ClientInfo } from "./http/api-client.js";
export { type ApiFailure, toHyperError } from "./map-api-failure.js";
export type { ContractIssue } from "./readers/tolerant.js";
export type { PaymentMethodList } from "./readers/payment-method-list.js";
