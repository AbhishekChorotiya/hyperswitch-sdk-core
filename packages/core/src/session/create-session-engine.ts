import { parseCredential } from "../api/credential.js";
import type { CredentialInput } from "../api/credential.js";
import { createV1Gateway } from "../api/payments-gateway.js";
import type { ClientInfo } from "../api/http/interceptors.js";
import { toHyperError } from "../api/map-api-failure.js";
import type { ContractIssue } from "../api/readers/tolerant.js";
import type { HyperErrorCode } from "../errors/codes.js";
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
import type { SessionMachineState } from "./session-machine.js";
import type { SessionSnapshot } from "./snapshot.js";
import { createSnapshotStore } from "./snapshot-store.js";
import type { ReadableStore } from "./snapshot-store.js";

export interface SessionEngineConfig {
  readonly publishableKey: string;
  readonly credential: CredentialInput;
  /** API origin for this session: the merchant's `apiBaseUrl` or the key environment's default. */
  readonly apiBaseUrl: string;
  readonly locale: string;
  readonly client: Pick<ClientInfo, "version" | "source" | "platform">;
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
): Promise<Result<SessionEngine>> {
  const { ports, logger } = config;
  const credential = parseCredential(config.credential, { publishableKey: config.publishableKey });
  const startedAt = ports.clock.now();
  const messages = (code: HyperErrorCode): string => ERROR_MESSAGES_EN[code];
  const gateway = createV1Gateway({
    baseUrl: config.apiBaseUrl,
    publishableKey: config.publishableKey,
    credential,
    client: { ...config.client, locale: config.locale, browserName: ports.device.browserName() },
    ports,
    nextId: config.nextId,
    messages,
    reportContract: (issue) => {
      reportContractIssue(logger, issue);
    },
    onCapabilityMissing: (name, backendVersion) => {
      logger.log(
        "contract.capability_fallback",
        {
          name: safe(name),
          ...(backendVersion !== undefined && {
            "hyperswitch.backend.version": safe(backendVersion),
          }),
        },
        "WARN",
      );
    },
  });

  const actor = startSessionMachine(() => gateway.loadPaymentMethodList(), ports.clock);
  const loaded = await actor.settled;

  if (loaded.state === "failed") {
    const failure = loaded.failure;
    if (failure?.kind === "integration") throw failure.error;
    if (failure === undefined) {
      // SECURITY: only the error class name; the message may contain anything.
      const type = loaded.bug instanceof Error ? loaded.bug.name : typeof loaded.bug;
      logger.log("exception", { "exception.type": safe(type) }, "ERROR");
    }
    // A thrown load, or `reconcile` (IR_14, which E1 never answers), is a retryable internal error.
    return err(
      failure?.kind === "error"
        ? failure.error
        : toHyperError("internal_error", messages, { isRetryable: true }),
    );
  }

  const store = createSnapshotStore({
    id: credential.paymentId,
    state: publicState(loaded.state),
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
    const next = publicState(state);
    if (next === previous.state) return;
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

/** `loading` and `failed` are never observed after `settled`; treat them as `ready` for typing. */
function publicState(state: SessionMachineState): SessionState {
  return state === "loading" || state === "failed" ? "ready" : state;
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
