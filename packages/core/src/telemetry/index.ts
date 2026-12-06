export { createBatcher } from "./batcher.js";
export type { Batcher, BatcherOptions } from "./batcher.js";
export { SEVERITY_NUMBERS } from "./catalog.js";
export type {
  TelemetryCatalog,
  TelemetryElementType,
  TelemetryEventAttributes,
  TelemetryEventName,
  TelemetrySeverity,
  TelemetrySeverityNumber,
} from "./catalog.js";
export { createConsoleTransport } from "./console-transport.js";
export type { ConsoleSink } from "./console-transport.js";
export { createLogger, DEFAULT_SAMPLE_RATES } from "./logger.js";
export type { Logger, LoggerOptions, TelemetrySampleRates } from "./logger.js";
export type {
  TelemetryBatch,
  TelemetryRecord,
  TelemetryResource,
  TelemetryValue,
} from "./record.js";
export { redact, redactAttributes, redactString } from "./redact.js";
export { safe } from "./safe-string.js";
export type { SafeAttributes, SafeString } from "./safe-string.js";
export type { TelemetrySendOptions, TelemetryTransportPort } from "../ports/telemetry-transport.js";
