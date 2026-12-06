import type { TelemetryEventName, TelemetrySeverity, TelemetrySeverityNumber } from "./catalog.js";

/** A JSON-safe value that has been through the scrubber. */
export type TelemetryValue =
  | string
  | number
  | boolean
  | null
  | readonly TelemetryValue[]
  | { readonly [key: string]: TelemetryValue };

/** One event, shaped like an OpenTelemetry LogRecord (doc 08 §4). */
export interface TelemetryRecord {
  /** Nanoseconds since the Unix epoch, as a string because it exceeds `Number.MAX_SAFE_INTEGER`. */
  readonly timeUnixNano: string;
  readonly severityNumber: TelemetrySeverityNumber;
  readonly severityText: TelemetrySeverity;
  readonly eventName: TelemetryEventName;
  readonly traceId?: string;
  readonly spanId?: string;
  readonly attributes: Readonly<Record<string, TelemetryValue>>;
}

/** Resource attributes such as `service.name` and `session.id`, sent once per batch. */
export type TelemetryResource = Readonly<Record<string, TelemetryValue>>;

/** What a transport sends: the resource once, then the records. */
export interface TelemetryBatch {
  readonly resource: TelemetryResource;
  readonly records: readonly TelemetryRecord[];
}

/** Converts `ClockPort.now()` milliseconds to OTLP `timeUnixNano`. */
export function toUnixNano(ms: number): string {
  // String concatenation keeps full precision; ms * 1e6 would lose it as a float.
  return `${Math.round(ms)}000000`;
}
