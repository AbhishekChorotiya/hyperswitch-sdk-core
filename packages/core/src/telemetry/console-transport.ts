import type { TelemetryTransportPort } from "../ports/telemetry-transport.js";

/** Where the console transport writes. Injected because core cannot use `console` (doc 17 §3). */
export interface ConsoleSink {
  log(...args: unknown[]): void;
}

/**
 * A transport that prints each record to `sink`, for local debugging.
 * Records are already scrubbed when they reach a transport.
 */
export function createConsoleTransport(sink: ConsoleSink): TelemetryTransportPort {
  return {
    send(batch) {
      for (const record of batch.records) {
        sink.log(`[Hyperswitch] ${record.severityText} ${record.eventName}`, record.attributes);
      }
      return Promise.resolve();
    },
  };
}
