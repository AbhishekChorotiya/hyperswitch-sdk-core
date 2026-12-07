// Public merchant-facing types, authored once and re-exported by `@hyperswitch/hyper-js` (doc 07 §11).
export type {
  AvailablePaymentMethod,
  PaymentExperience,
  PaymentKind,
  PaymentStatus,
  PaymentSummary,
} from "../domain/index.js";
export {
  type HyperError,
  type HyperErrorCode,
  type HyperErrorType,
  IntegrationError,
  type IntegrationErrorCode,
  isHyperError,
} from "../errors/index.js";
export type { Hyper, HyperFactory, HyperOptions } from "./hyper.js";
export type { PaymentSession, PaymentSessionOptions, SessionState } from "./payment-session.js";
