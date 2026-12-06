// Public merchant-facing types, authored once and re-exported by `@hyperswitch/hyper-js` (doc 07 §11).
export type {
  AvailablePaymentMethod,
  PaymentExperience,
  PaymentKind,
  PaymentSummary,
} from "../domain/payment.js";
export type { PaymentStatus } from "../domain/payment-status.js";
export type { HyperErrorCode, HyperErrorType, IntegrationErrorCode } from "../errors/codes.js";
export type { HyperError } from "../errors/hyper-error.js";
export { IntegrationError } from "../errors/integration-error.js";
export { isHyperError } from "../errors/is-hyper-error.js";
export type { Hyper, HyperFactory, HyperOptions } from "./hyper.js";
export type { PaymentSession, PaymentSessionOptions, SessionState } from "./payment-session.js";
