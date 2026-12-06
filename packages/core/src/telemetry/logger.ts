import type { ClockPort } from "../ports/clock.js";
import type { RandomPort } from "../ports/random.js";
import type { TelemetrySendOptions, TelemetryTransportPort } from "../ports/telemetry-transport.js";
import { createBatcher } from "./batcher.js";
import { SEVERITY_NUMBERS } from "./catalog.js";
import type { TelemetryEventName, TelemetrySeverity } from "./catalog.js";
import { toUnixNano } from "./record.js";
import type { TelemetryResource } from "./record.js";
import { redactAttributes } from "./redact.js";
import type { SafeAttributes } from "./safe-string.js";

/** Share of `DEBUG` and `INFO` records kept, by event name (from 0 to 1, default 1). */
export type TelemetrySampleRates = Readonly<Partial<Record<TelemetryEventName, number>>>;

/** Sampling from doc 08 §7: funnel events are kept, `http.client.request` at 25 %. */
export const DEFAULT_SAMPLE_RATES: TelemetrySampleRates = { "http.client.request": 0.25 };

export interface LoggerOptions {
  readonly clock: ClockPort;
  /** Draws sampling decisions. */
  readonly random: RandomPort;
  readonly transport: TelemetryTransportPort;
  /** Added to the resource as `session.id`. */
  readonly sessionId: string;
  /**
   * Lowest severity kept. `DEBUG` only when the merchant set `logLevel: 'debug'` with a test key
   * (doc 08 §7); the caller decides.
   */
  readonly level: TelemetrySeverity;
  /** Default {@link DEFAULT_SAMPLE_RATES}. `WARN` and `ERROR` are never sampled. */
  readonly sampleRates?: TelemetrySampleRates;
  /**
   * Resource attributes sent once per batch: `service.name`, `service.version`,
   * `telemetry.sdk.language`, `hyperswitch.merchant.id`, … (doc 08 §4).
   */
  readonly resource: TelemetryResource;
}

/** Typed telemetry logger for one session (doc 08). */
export interface Logger {
  /**
   * Records catalog event `name`. Scrubs the attributes, applies level and sampling, and buffers
   * the record. Never throws for a transport failure.
   *
   * @param severity default `INFO`
   */
  log<Name extends TelemetryEventName>(
    name: Name,
    attributes: SafeAttributes<Name>,
    severity?: TelemetrySeverity,
  ): void;
  /** Sends buffered records now. Pass `{ isUnloading: true }` on `pagehide` or when hidden. */
  flush(options?: TelemetrySendOptions): void;
  /** Sends what is buffered, then stops. Later calls do nothing. */
  destroy(): void;
}

/**
 * Creates the telemetry logger of one session.
 *
 * @example
 * const logger = createLogger({ clock, random, transport, sessionId, level: "INFO", resource });
 * logger.log("element.ready", { "hyperswitch.element.type": "card", duration_ms: 610 });
 */
export function createLogger(options: LoggerOptions): Logger {
  const { clock, random, transport, sessionId, level } = options;
  const sampleRates = options.sampleRates ?? DEFAULT_SAMPLE_RATES;
  const minimumSeverity = SEVERITY_NUMBERS[level];
  const batcher = createBatcher({
    clock,
    transport,
    // `session.id` is SDK-generated; set after scrubbing so a uuid is never mistaken for a PAN.
    resource: { ...redactAttributes(options.resource), "session.id": sessionId },
  });
  let isDestroyed = false;

  const isSampledIn = (rate: number): boolean => {
    if (rate >= 1) return true;
    if (rate <= 0) return false;
    const [high = 0, low = 0] = random.getRandomValues(new Uint8Array(2));
    return (high * 256 + low) / 65536 < rate;
  };

  return {
    log(name, attributes, severity = "INFO") {
      if (isDestroyed) return;
      const severityNumber = SEVERITY_NUMBERS[severity];
      if (severityNumber < minimumSeverity) return;
      if (severityNumber < SEVERITY_NUMBERS.WARN && !isSampledIn(sampleRates[name] ?? 1)) return;
      batcher.add({
        timeUnixNano: toUnixNano(clock.now()),
        severityNumber,
        severityText: severity,
        eventName: name,
        // SECURITY: scrub before buffering, even though the types already require safe values.
        attributes: redactAttributes(attributes),
      });
    },
    flush(flushOptions = { isUnloading: false }) {
      batcher.flush(flushOptions);
    },
    destroy() {
      if (isDestroyed) return;
      isDestroyed = true;
      batcher.flush({ isUnloading: false });
      batcher.destroy();
    },
  };
}
