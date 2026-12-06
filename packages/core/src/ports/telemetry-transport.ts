import type { TelemetryBatch } from "../telemetry/record.js";

export interface TelemetrySendOptions {
  /**
   * The page is being hidden or unloaded (web `visibilitychange` / `pagehide`, app going to the
   * background on React Native), so the send must survive it: `sendBeacon` or `keepalive`.
   */
  readonly isUnloading: boolean;
}

/**
 * Sends telemetry batches as OTLP/HTTP JSON (doc 08 §7): `fetch(…, { keepalive: true })` with a
 * `sendBeacon` fallback on web, native HTTP on React Native.
 *
 * Telemetry is best-effort: a rejected promise is ignored and the batch is not retried.
 */
export interface TelemetryTransportPort {
  send(batch: TelemetryBatch, options: TelemetrySendOptions): Promise<void>;
}
