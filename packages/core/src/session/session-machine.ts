import { assign, createActor, fromPromise, setup, waitFor } from "xstate";

import type { ApiFailure } from "../api/map-api-failure.js";
import type { PaymentMethodList } from "../api/readers/payment-method-list.js";
import { isTerminalPaymentStatus } from "../domain/payment-status.js";
import type { Result } from "../lib/result.js";
import type { ClockPort } from "../ports/clock.js";

/** States of the session lifecycle (doc 25 §6). `loading` and `failed` are internal. */
export type SessionMachineState =
  "loading" | "ready" | "completed" | "expired" | "failed" | "destroyed";

interface SessionMachineSnapshot {
  readonly state: SessionMachineState;
  /** Set once E1 loaded. */
  readonly list: PaymentMethodList | undefined;
  /** Set in `failed` after an expected failure. */
  readonly failure: ApiFailure | undefined;
  /** Set in `failed` when the load threw: an SDK bug. */
  readonly bug: unknown;
}

/** A running session machine, narrowed to what the engine uses. */
export interface SessionActor {
  /** Resolves with the first snapshot after `loading`. */
  readonly settled: Promise<SessionMachineSnapshot>;
  subscribe(listener: (snapshot: SessionMachineSnapshot) => void): void;
  stop(): void;
}

type Load = () => Promise<Result<PaymentMethodList, ApiFailure>>;

// `setTimeout` fires at once for delays above 2^31 - 1 ms (about 24.8 days), and the backend
// allows `session_expiry` up to 3 months. Longer waits re-arm in steps of this size.
const MAX_TIMER_MS = 2_147_483_647;

const isExpiredFailure = (failure: ApiFailure): boolean =>
  failure.kind === "error" && failure.error.code === "session_expired";

// Shape of the lifecycle only; the E1 call is injected through `provide` (doc 28 §6.1).
// `busy` (flows) and `refresh` arrive with confirm in M1.
const machine = setup({
  types: {
    context: {} as Omit<SessionMachineSnapshot, "state"> & { readonly now: () => number },
    events: {} as { readonly type: "session.destroy" },
    input: {} as { readonly now: () => number },
  },
  actors: {
    load: fromPromise<Result<PaymentMethodList, ApiFailure>>(() =>
      Promise.reject(new Error("`load` is provided by the engine")),
    ),
  },
  delays: {
    // The actor's clock (ClockPort) runs the timer; `now` reads the same clock.
    untilExpiry: ({ context }) => {
      const expiresAt = context.list?.payment.expiresAt;
      const remaining = expiresAt === undefined ? 0 : Date.parse(expiresAt) - context.now();
      return Math.min(Math.max(0, remaining), MAX_TIMER_MS);
    },
  },
  guards: {
    isTerminal: ({ context }) =>
      context.list !== undefined && isTerminalPaymentStatus(context.list.payment.status),
    hasExpiry: ({ context }) => context.list?.payment.expiresAt !== undefined,
    isPastExpiry: ({ context }) => {
      const expiresAt = context.list?.payment.expiresAt;
      return expiresAt !== undefined && Date.parse(expiresAt) <= context.now();
    },
  },
}).createMachine({
  id: "session",
  context: ({ input }) => ({ now: input.now, list: undefined, failure: undefined, bug: undefined }),
  initial: "loading",
  on: { "session.destroy": ".destroyed" },
  states: {
    loading: {
      invoke: {
        src: "load",
        onDone: [
          {
            guard: ({ event }) => event.output.ok,
            target: "loaded",
            actions: assign({
              list: ({ event }) => (event.output.ok ? event.output.value : undefined),
            }),
          },
          {
            guard: ({ event }) => !event.output.ok && isExpiredFailure(event.output.error),
            target: "expired",
          },
          {
            target: "failed",
            actions: assign({
              failure: ({ event }) => (event.output.ok ? undefined : event.output.error),
            }),
          },
        ],
        // A thrown load is an SDK bug, not an expected failure.
        onError: { target: "failed", actions: assign({ bug: ({ event }) => event.error }) },
      },
    },
    loaded: {
      always: [{ guard: "isTerminal", target: "completed" }, { target: "ready" }],
    },
    ready: {
      after: {
        untilExpiry: [
          { guard: "isPastExpiry", target: "expired" },
          { guard: "hasExpiry", target: "ready", reenter: true },
        ],
      },
    },
    completed: {},
    expired: {},
    /** Internal: `initPaymentSession` rejects instead of exposing it (doc 25 §6). */
    failed: { type: "final" },
    destroyed: { type: "final" },
  },
});

/** Starts the session machine: loads E1 with `load`, then runs the expiry timer on `clock`. */
export function startSessionMachine(load: Load, clock: ClockPort): SessionActor {
  const actor = createActor(machine.provide({ actors: { load: fromPromise(load) } }), {
    clock,
    input: { now: () => clock.now() },
  });
  const toSnapshot = (): SessionMachineSnapshot => {
    const { value, context } = actor.getSnapshot();
    // `loaded` is transient (`always`), so it is never observed outside the machine.
    return {
      state: value === "loaded" ? "loading" : value,
      list: context.list,
      failure: context.failure,
      bug: context.bug,
    };
  };
  actor.start();
  return {
    settled: waitFor(actor, (snapshot) => snapshot.value !== "loading", { timeout: Infinity }).then(
      toSnapshot,
    ),
    subscribe(listener) {
      actor.subscribe(() => {
        listener(toSnapshot());
      });
    },
    stop() {
      // A final state (`failed`, `destroyed`) has already stopped the actor.
      if (actor.getSnapshot().status !== "active") return;
      actor.send({ type: "session.destroy" });
      actor.stop();
    },
  };
}
