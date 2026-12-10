// Public surface of the telemetry module: the logger and the scrubbing helper for free text.
export { createLogger, type Logger, type LoggerOptions } from "./logger.js";
export type { TelemetryBatch } from "./record.js";
export { safe } from "./safe-string.js";
