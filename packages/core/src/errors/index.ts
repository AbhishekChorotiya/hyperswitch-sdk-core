// Public barrel for the errors folder.
export {
  HYPER_ERROR_TYPES,
  type OpenPurchaseErrorCode,
  type OpenPurchaseErrorType,
  type IntegrationErrorCode,
} from "./codes.js";
export type { OpenPurchaseError } from "./open-purchase-error.js";
export { IntegrationError } from "./integration-error.js";
export { isOpenPurchaseError } from "./is-open-purchase-error.js";
export { ERROR_MESSAGES_EN } from "./messages-en.js";
