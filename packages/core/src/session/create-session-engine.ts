import { parseCredential } from "../api/credential.js";
import type { CredentialInput } from "../api/credential.js";
import { createV1Gateway } from "../api/payments-gateway.js";
import type { PaymentsGateway } from "../api/payments-gateway.js";
import type { ContractIssue } from "../api/readers/tolerant.js";
import { isTerminalPaymentStatus } from "../domain/payment-status.js";
import { ERROR_MESSAGES_EN } from "../errors/messages-en.js";
import { err, ok } from "../lib/result.js";
import type { Result } from "../lib/result.js";
import type { TimerHandle } from "../ports/clock.js";
import type { ClockPort } from "../ports/clock.js";
import type { HttpPort } from "../ports/http.js";
import type { SessionState } from "../public/payment-session.js";
import type { Logger } from "../telemetry/logger.js";
import { safe } from "../telemetry/safe-string.js";
import type { SessionSnapshot } from "./snapshot.js";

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
    readonly browserName?: string;
  };
  readonly ports: { readonly http: HttpPort; readonly clock: ClockPort };
  readonly nextId: () => string;
  /** Owned by the caller, which flushes and destroys it. */
  readonly logger: Logger;
}

/** The session engine: owns the credential and every backend call for one payment (doc 25 §3). */
export interface SessionEngine {
  getSnapshot(): SessionSnapshot;
  /** Calls `listener` after every change. Returns a function that removes it. */
  subscribe(listener: (snapshot: SessionSnapshot) => void): () => void;
  destroy(): void;
}

/**
 * Creates the engine for one session and loads it (E1). Resolves once the session is usable.
 *
 * - Expired credentials resolve with `state: 'expired'` (doc 07 §5.2).
 * - Network and server failures resolve with `err(HyperError)`; the caller rejects with it.
 *
 * M0: E1 only. The session machine, E2/E3 and saved methods are added in M1.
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
  const gateway: PaymentsGateway = createV1Gateway({
    baseUrl: config.apiBaseUrl,
    publishableKey: config.publishableKey,
    credential,
    client: { ...config.client, locale: config.locale },
    ports,
    nextId: config.nextId,
    messages: (code) => ERROR_MESSAGES_EN[code],
    reportContract: (issue) => {
      reportContractIssue(logger, issue);
    },
  });

  const loaded = await gateway.loadPaymentMethodList(signal ? { signal } : {});
  if (!loaded.ok) {
    const failure = loaded.error;
    if (failure.kind === "integration") throw failure.error;
    if (failure.kind === "error" && failure.error.code !== "session_expired") {
      return err(failure.error);
    }
  }

  const listeners = new Set<(snapshot: SessionSnapshot) => void>();
  // Boxed, because a `TimerHandle` is opaque and may itself be `undefined`-like.
  let expiryTimer: { readonly handle: TimerHandle } | undefined;
  const initial: SessionSnapshot = loaded.ok
    ? {
        id: credential.paymentId,
        state: isTerminalPaymentStatus(loaded.value.payment.status) ? "completed" : "ready",
        payment: loaded.value.payment,
        paymentMethods: loaded.value.paymentMethods,
      }
    : // An expired session still resolves; it has nothing to show (doc 07 §5.2).
      {
        id: credential.paymentId,
        state: "expired",
        payment: { id: credential.paymentId, status: "expired", amount: 0, kind: "payment" },
        paymentMethods: [],
      };
  let snapshot: SessionSnapshot = Object.freeze(initial);

  const update = (state: SessionState): void => {
    if (snapshot.state === state) return;
    logger.log("session.state.changed", {
      "hyperswitch.session.from": safe(snapshot.state),
      "hyperswitch.session.to": safe(state),
    });
    snapshot = Object.freeze({ ...snapshot, state });
    for (const listener of listeners) listener(snapshot);
  };

  if (snapshot.state === "expired") {
    logger.log("session.expired", { reason: "backend" }, "WARN");
  } else {
    logger.log("session.ready", {
      "hyperswitch.payment_method.count": snapshot.paymentMethods.length,
      "hyperswitch.saved_method.count": 0,
      duration_ms: ports.clock.now() - startedAt,
    });
    const expiresAt = snapshot.payment.expiresAt ? Date.parse(snapshot.payment.expiresAt) : NaN;
    if (snapshot.state === "ready" && Number.isFinite(expiresAt)) {
      expiryTimer = {
        handle: ports.clock.setTimeout(
          () => {
            logger.log("session.expired", { reason: "timer" }, "WARN");
            update("expired");
          },
          Math.max(0, expiresAt - ports.clock.now()),
        ),
      };
    }
  }

  return ok({
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy() {
      if (snapshot.state === "destroyed") return;
      if (expiryTimer) ports.clock.clearTimeout(expiryTimer.handle);
      update("destroyed");
      listeners.clear();
    },
  });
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
