import type { ClockPort, TimerHandle } from "../ports/clock.js";
import type { TelemetrySendOptions, TelemetryTransportPort } from "../ports/telemetry-transport.js";
import { SEVERITY_NUMBERS } from "./catalog.js";
import type { TelemetryEventName } from "./catalog.js";
import { toUnixNano } from "./record.js";
import type { TelemetryBatch, TelemetryRecord, TelemetryResource } from "./record.js";

const BUFFER_CAPACITY = 200;
const BATCH_SIZE = 20;
const IDLE_FLUSH_MS = 5000;
const MAX_RECORDS_PER_EVENT = 50;
const MAX_RECORDS_PER_SESSION = 500;

export interface BatcherOptions {
  readonly clock: ClockPort;
  readonly transport: TelemetryTransportPort;
  /** Sent once with every batch. */
  readonly resource: TelemetryResource;
}

/** Buffers scrubbed records and sends them in batches (doc 08 §7). */
export interface Batcher {
  add(record: TelemetryRecord): void;
  /** Sends buffered records now. Pass `isUnloading` when the page or app is going away. */
  flush(options: TelemetrySendOptions): void;
  /** Drops buffered records and stops the idle timer. Later calls do nothing. */
  destroy(): void;
}

/**
 * Creates the batcher for one session (doc 08 §7).
 *
 * Flushes at 20 records, after 5 s without a new record, at once for `ERROR`, and on
 * {@link Batcher.flush}. Accepts at most 50 records per event name and 500 per session; the
 * ring buffer keeps the newest 200. Dropped records are counted and reported as one
 * `telemetry.dropped` record in the next batch.
 */
export function createBatcher({ clock, transport, resource }: BatcherOptions): Batcher {
  const buffer: TelemetryRecord[] = [];
  const acceptedByName = new Map<TelemetryEventName, number>();
  // Drops since the last `telemetry.dropped` record.
  const droppedByName = new Map<string, number>();
  let acceptedTotal = 0;
  let idleTimer: { readonly handle: TimerHandle } | undefined;
  let isDestroyed = false;

  const countDrop = (name: TelemetryEventName): void => {
    droppedByName.set(name, (droppedByName.get(name) ?? 0) + 1);
  };

  const stopIdleTimer = (): void => {
    if (idleTimer) clock.clearTimeout(idleTimer.handle);
    idleTimer = undefined;
  };

  const flush = ({ isUnloading }: TelemetrySendOptions): void => {
    if (isDestroyed) return;
    stopIdleTimer();
    if (droppedByName.size > 0) {
      buffer.push({
        timeUnixNano: toUnixNano(clock.now()),
        severityNumber: SEVERITY_NUMBERS.WARN,
        severityText: "WARN",
        eventName: "telemetry.dropped",
        attributes: { counts: Object.fromEntries(droppedByName) },
      });
      droppedByName.clear();
    }
    if (buffer.length === 0) return;
    sendQuietly(transport, { resource, records: buffer.splice(0) }, { isUnloading });
  };

  return {
    add(record) {
      if (isDestroyed) return;
      const count = acceptedByName.get(record.eventName) ?? 0;
      if (count >= MAX_RECORDS_PER_EVENT || acceptedTotal >= MAX_RECORDS_PER_SESSION) {
        countDrop(record.eventName);
        return;
      }
      acceptedByName.set(record.eventName, count + 1);
      acceptedTotal++;

      if (buffer.length >= BUFFER_CAPACITY) {
        const oldest = buffer.shift();
        if (oldest) countDrop(oldest.eventName);
      }
      buffer.push(record);

      if (record.severityNumber >= SEVERITY_NUMBERS.ERROR || buffer.length >= BATCH_SIZE) {
        flush({ isUnloading: false });
        return;
      }
      stopIdleTimer();
      idleTimer = {
        handle: clock.setTimeout(() => {
          idleTimer = undefined;
          flush({ isUnloading: false });
        }, IDLE_FLUSH_MS),
      };
    },
    flush,
    destroy() {
      stopIdleTimer();
      buffer.length = 0;
      isDestroyed = true;
    },
  };
}

// Telemetry is best-effort: a failing transport must never break a payment flow.
function sendQuietly(
  transport: TelemetryTransportPort,
  batch: TelemetryBatch,
  options: TelemetrySendOptions,
): void {
  try {
    transport.send(batch, options).catch(() => undefined);
  } catch {
    // A transport that throws synchronously is treated like a rejected send.
  }
}
