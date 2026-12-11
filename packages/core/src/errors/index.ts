// Public barrel for the errors folder.
export {
  HYPER_ERROR_TYPES,
  type OpErrorCode,
  type OpErrorType,
  type IntegrationErrorCode,
} from "./codes.js";
export type { OpError } from "./op-error.js";
export { IntegrationError } from "./integration-error.js";
export { isOpError } from "./is-op-error.js";
export { ERROR_MESSAGES_EN } from "./messages-en.js";
