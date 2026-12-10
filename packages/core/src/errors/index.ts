// Public barrel for the errors folder.
export {
  HYPER_ERROR_TYPES,
  type HyperErrorCode,
  type HyperErrorType,
  type IntegrationErrorCode,
} from "./codes.js";
export type { HyperError } from "./hyper-error.js";
export { IntegrationError } from "./integration-error.js";
export { isHyperError } from "./is-hyper-error.js";
export { ERROR_MESSAGES_EN } from "./messages-en.js";
