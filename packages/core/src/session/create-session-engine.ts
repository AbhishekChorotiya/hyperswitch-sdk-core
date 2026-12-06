import { parseCredential } from "../api/credential.js";
import type { CredentialInput } from "../api/credential.js";
import type { SessionSnapshot } from "./snapshot.js";

export interface SessionEngineConfig {
  readonly publishableKey: string;
  readonly credential: CredentialInput;
}

/** The session engine: owns the credential and every backend call for one payment (doc 25 §3). */
export interface SessionEngine {
  getSnapshot(): SessionSnapshot;
  /** Calls `listener` after every change. Returns a function that removes it. */
  subscribe(listener: (snapshot: SessionSnapshot) => void): () => void;
  destroy(): void;
}

/**
 * Creates the engine for one session.
 *
 * M0 stub: validates the credential and exposes a `ready` snapshot. Backend calls, the session
 * machine and ports are added in M1.
 *
 * @throws IntegrationError for a malformed or mismatched credential
 */
export function createSessionEngine(config: SessionEngineConfig): SessionEngine {
  const credential = parseCredential(config.credential, { publishableKey: config.publishableKey });
  const listeners = new Set<(snapshot: SessionSnapshot) => void>();
  let snapshot: SessionSnapshot = Object.freeze({ id: credential.paymentId, state: "ready" });

  const update = (next: SessionSnapshot): void => {
    snapshot = Object.freeze(next);
    for (const listener of listeners) listener(snapshot);
  };

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy() {
      if (snapshot.state === "destroyed") return;
      update({ ...snapshot, state: "destroyed" });
      listeners.clear();
    },
  };
}
