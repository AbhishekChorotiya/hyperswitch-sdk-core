import { parseCredential } from "../api/credential.js";
import type { CredentialInput } from "../api/credential.js";
import { createV1Gateway } from "../api/payments-gateway.js";
import type { ContractIssue } from "../api/readers/tolerant.js";
import type { HyperError } from "../errors/hyper-error.js";
import { ERROR_MESSAGES_EN } from "../errors/messages-en.js";
import { err, ok } from "../lib/result.js";
import type { Result } from "../lib/result.js";
import type { ClockPort } from "../ports/clock.js";
import type { DevicePort } from "../ports/device.js";
import type { HttpPort } from "../ports/http.js";
import type { SessionState } from "../public/payment-session.js";
import type { Logger } from "../telemetry/logger.js";
import { safe } from "../telemetry/safe-string.js";
import { startSessionMachine } from "./session-machine.js";
import type { LoadFailure, SessionActor, SessionMachineState } from "./session-machine.js";
import type { SessionSnapshot } from "./snapshot.js";
import { createSnapshotStore } from "./snapshot-store.js";
import type { ReadableStore } from "./snapshot-store.js";

export interface SessionEngineConfig {
  readonly publishableKey: string;
  readonly credential: CredentialInput;
  /** API origin for this session: the merchant's `apiBaseUrl` or the key environment's default. */
  readonly apiBaseUrl: string;
  readonly locale: string;
  readonly client: {
    readonly version: string;
    readonly source: "hyperswitch-web" | "hyperswitch-rn";
    readonly platform: "web" | "ios" | "android";
  };
  readonly ports: {
    readonly http: HttpPort;
    readonly clock: ClockPort;
    readonly device: DevicePort;
  };
  readonly nextId: () => string;
  /** Owned by the caller, which flushes and destroys it. */
  readonly logger: Logger;
}

/** The session engine: owns the credential and every backend call for one payment (doc 25 §3). */
export interface SessionEngine {
  /** Read-only snapshot store; the engine is its only writer (doc 06 §1). */
  readonly snapshot: ReadableStore<SessionSnapshot>;
  destroy(): void;
}

/** Machine states that are public session states; the rest are internal (doc 25 §6). */
const PUBLIC_STATES: Readonly<Partial<Record<SessionMachineState, SessionState>>> = {
  ready: "ready",
  completed: "completed",
  expired: "expired",
  destroyed: "destroyed",
};

/**
 * Creates the engine for one session and loads it (E1). Resolves once the session is usable.
 *
 * - Expired credentials resolve with `state: 'expired'` (doc 07 §5.2).
 * - Network and server failures resolve with `err(HyperError)`; the caller rejects with it.
 *
 * M0: E1 only. Confirm (`busy`), E2/E3 and saved methods are added in M1.
 *
 * @throws IntegrationError for a malformed, mismatched or rejected credential
 */
export async function createSessionEngine(
  config: SessionEngineConfig,
  { signal }: { signal?: AbortSignal } = {},
): Promise<Result<SessionEngine>> {
  const { ports, logger } = config;
  const credential = parseCredential(config.credential, { publishableKey: config.publishableKey });
  const startedAt = ports.clock.now();
  const browserName = ports.device.browserName();
  const gateway = createV1Gateway({
    baseUrl: config.apiBaseUrl,
    publishableKey: config.publishableKey,
    credential,
    client: {
      ...config.client,
      locale: config.locale,
      ...(browserName !== undefined && { browserName }),
    },
    ports,
    nextId: config.nextId,
    messages: (code) => ERROR_MESSAGES_EN[code],
    reportContract: (issue) => {
      reportContractIssue(logger, issue);
    },
    onCapabilityMissing: (name) => {
      const version = gateway.capabilities.backendVersion;
      logger.log(
        "contract.capability_fallback",
        {
          name: safe(name),
          ...(version !== undefined && { "hyperswitch.backend.version": safe(version) }),
        },
        "WARN",
      );
    },
  });

  const actor = startSessionMachine(
    {
      async loadPaymentMethodList() {
        const loaded = await gateway.loadPaymentMethodList(signal ? { signal } : {});
        if (loaded.ok) return loaded;
        const failure = loaded.error;
        // E1 never answers IR_14; if it did, the response is unexpected.
        if (failure.kind === "reconcile")
          return err<LoadFailure>({ kind: "error", error: unexpected() });
        if (failure.kind === "error" && failure.error.code === "session_expired") {
          return err<LoadFailure>({ kind: "expired" });
        }
        return err<LoadFailure>(failure);
      },
    },
    { clock: ports.clock },
  );
  const loaded = await settled(actor);

  if (loaded.state === "failed") {
    actor.stop();
    if (loaded.failure?.kind === "integration") throw loaded.failure.error;
    return err(loaded.failure?.error ?? unexpected());
  }

  const store = createSnapshotStore({
    id: credential.paymentId,
    state: PUBLIC_STATES[loaded.state] ?? "ready",
    // An expired session still resolves; it has nothing to show (doc 07 §5.2).
    payment: loaded.list?.payment ?? {
      id: credential.paymentId,
      status: "expired",
      amount: 0,
      kind: "payment",
    },
    paymentMethods: loaded.list?.paymentMethods ?? [],
  });

  if (loaded.state === "expired") {
    logger.log("session.expired", { reason: "backend" }, "WARN");
  } else {
    logger.log("session.ready", {
      "hyperswitch.payment_method.count": loaded.list?.paymentMethods.length ?? 0,
      "hyperswitch.saved_method.count": 0,
      duration_ms: ports.clock.now() - startedAt,
    });
  }

  // Machine → store: readers never reach into the actor (doc 06 §3).
  actor.subscribe(({ state }) => {
    const previous = store.readable.getState();
    const next = PUBLIC_STATES[state];
    if (next === undefined || next === previous.state) return;
    if (next === "expired") logger.log("session.expired", { reason: "timer" }, "WARN");
    logger.log("session.state.changed", {
      "hyperswitch.session.from": safe(previous.state),
      "hyperswitch.session.to": safe(next),
    });
    store.write({ ...previous, state: next });
  });

  return ok({
    snapshot: store.readable,
    destroy() {
      actor.stop();
    },
  });
}

/** Resolves with the first snapshot after `loading`. */
function settled(actor: SessionActor): Promise<ReturnType<SessionActor["getSnapshot"]>> {
  return new Promise((resolve) => {
    const current = actor.getSnapshot();
    if (current.state !== "loading") {
      resolve(current);
      return;
    }
    const unsubscribe = actor.subscribe((snapshot) => {
      if (snapshot.state === "loading") return;
      unsubscribe();
      resolve(snapshot);
    });
  });
}

function unexpected(): HyperError {
  return {
    type: "api_error",
    code: "internal_error",
    message: ERROR_MESSAGES_EN.internal_error,
    retryable: true,
  };
}

function reportContractIssue(logger: Logger, issue: ContractIssue): void {
  // Enum values and schema paths are not PII (doc 28 §3); `safe()` still scrubs them.
  if (issue.kind === "unknown_value") {
    logger.log(
      "contract.unknown_value",
      { location: safe(issue.location), value: safe(issue.value) },
      "WARN",
    );
  } else {
    logger.log(
      "contract.schema_mismatch",
      { endpoint: safe(issue.endpoint), path: safe(issue.path) },
      "ERROR",
    );
  }
}
