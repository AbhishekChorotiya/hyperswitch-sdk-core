import { assign, createActor, fromPromise, setup, waitFor } from "xstate";

import type { ApiFailure, PaymentMethodList } from "../api/index.js";
import { isTerminalPaymentStatus, type PaymentSummary } from "../domain/index.js";
import type { Result } from "../lib/index.js";
import type { ClockPort } from "../ports/index.js";

/** States of the session lifecycle (doc 25 §6). `loading` and `failed` are internal. */
export type SessionMachineState =
  "loading" | "ready" | "busy" | "completed" | "expired" | "failed" | "destroyed";

/** Events a flow such as confirm sends (doc 06 §4.2). */
export type SessionFlowEvent =
  | { readonly type: "flow.start" }
  /** The flow ended with this payment; a terminal status completes the session. */
  | { readonly type: "flow.end"; readonly payment: PaymentSummary }
  | { readonly type: "flow.expired" };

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
  send(event: SessionFlowEvent): void;
  stop(): void;
}

type Load = () => Promise<Result<PaymentMethodList, ApiFailure>>;

// `setTimeout` fires at once for delays above 2^31 - 1 ms (about 24.8 days), and the backend
// allows `session_expiry` up to 3 months. Longer waits re-arm in steps of this size.
const MAX_TIMER_MS = 2_147_483_647;

const isExpiredFailure = (failure: ApiFailure): boolean =>
  failure.kind === "error" && failure.error.code === "session_expired";

// Shape of the lifecycle only; the E1 call is injected through `provide` (doc 28 §6.1).
// `refresh` arrives with saved methods in M1.
const machine = setup({
  types: {
    context: {} as Omit<SessionMachineSnapshot, "state"> & { readonly now: () => number },
    events: {} as { readonly type: "session.destroy" } | SessionFlowEvent,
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
      on: { "flow.start": "busy" },
      after: {
        untilExpiry: [
          { guard: "isPastExpiry", target: "expired" },
          { guard: "hasExpiry", target: "ready", reenter: true },
        ],
      },
    },
    // No expiry timer while busy, so a running flow (a 3DS challenge) is never cut off. `ready`
    // checks the expiry again when the flow ends.
    busy: {
      on: {
        "flow.end": {
          target: "loaded",
          actions: assign({
            list: ({ context, event }) =>
              context.list && { ...context.list, payment: event.payment },
          }),
        },
        "flow.expired": "expired",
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
    send(event) {
      // A flow that ends after `destroy()` has nothing left to update.
      if (actor.getSnapshot().status === "active") actor.send(event);
    },
    stop() {
      // A final state (`failed`, `destroyed`) has already stopped the actor.
      if (actor.getSnapshot().status !== "active") return;
      actor.send({ type: "session.destroy" });
      actor.stop();
    },
  };
}
