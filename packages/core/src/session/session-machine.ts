import { assign, createActor, fromPromise, setup } from "xstate";

import type { PaymentMethodList } from "../api/readers/payment-method-list.js";
import { isTerminalPaymentStatus } from "../domain/payment-status.js";
import type { HyperError } from "../errors/hyper-error.js";
import type { IntegrationError } from "../errors/integration-error.js";
import type { Result } from "../lib/result.js";
import type { ClockPort } from "../ports/clock.js";

/** What loading a session can end in, besides success (doc 25 §6). */
export type LoadFailure =
  | { readonly kind: "expired" }
  | { readonly kind: "error"; readonly error: HyperError }
  | { readonly kind: "integration"; readonly error: IntegrationError };

/** States of the session lifecycle (doc 25 §6). `loading` and `failed` are internal. */
export type SessionMachineState =
  "loading" | "ready" | "completed" | "expired" | "failed" | "destroyed";

export interface SessionMachineSnapshot {
  readonly state: SessionMachineState;
  readonly list: PaymentMethodList | undefined;
  readonly failure: Exclude<LoadFailure, { kind: "expired" }> | undefined;
}

/** Effects the machine needs; the engine provides real ones, tests provide fakes (doc 18). */
export interface SessionMachineEffects {
  /** E1. */
  loadPaymentMethodList(): Promise<Result<PaymentMethodList, LoadFailure>>;
}

/** A running session machine, narrowed to what the engine uses. */
export interface SessionActor {
  getSnapshot(): SessionMachineSnapshot;
  subscribe(listener: (snapshot: SessionMachineSnapshot) => void): () => void;
  expire(): void;
  stop(): void;
}

interface Context {
  readonly now: () => number;
  readonly list: PaymentMethodList | undefined;
  readonly failure: SessionMachineSnapshot["failure"];
}

type Event = { readonly type: "session.expire" } | { readonly type: "session.destroy" };

// Shape of the lifecycle only; effects are injected through `provide` (doc 28 §6.1).
// `busy` (flows) and `refresh` arrive with confirm in M1.
const machine = setup({
  types: {
    context: {} as Context,
    events: {} as Event,
    input: {} as { readonly now: () => number },
  },
  actors: {
    loadPaymentMethodList: fromPromise<Result<PaymentMethodList, LoadFailure>>(() =>
      Promise.reject(new Error("loadPaymentMethodList is provided by the engine")),
    ),
  },
  delays: {
    // The actor's clock (ClockPort) runs the timer; `now` is the same clock.
    untilExpiry: ({ context }) => {
      const expiresAt = context.list?.payment.expiresAt;
      return expiresAt === undefined ? 0 : Math.max(0, Date.parse(expiresAt) - context.now());
    },
  },
  guards: {
    isTerminal: ({ context }) =>
      context.list !== undefined && isTerminalPaymentStatus(context.list.payment.status),
    hasExpiry: ({ context }) => context.list?.payment.expiresAt !== undefined,
  },
}).createMachine({
  id: "session",
  context: ({ input }) => ({ now: input.now, list: undefined, failure: undefined }),
  initial: "loading",
  on: { "session.destroy": ".destroyed" },
  states: {
    loading: {
      invoke: {
        src: "loadPaymentMethodList",
        onDone: [
          {
            guard: ({ event }) => event.output.ok,
            target: "loaded",
            actions: assign({
              list: ({ event }) => (event.output.ok ? event.output.value : undefined),
            }),
          },
          {
            guard: ({ event }) => !event.output.ok && event.output.error.kind === "expired",
            target: "expired",
          },
          {
            target: "failed",
            actions: assign({
              failure: ({ event }) =>
                !event.output.ok && event.output.error.kind !== "expired"
                  ? event.output.error
                  : undefined,
            }),
          },
        ],
        // A thrown effect is an SDK bug, not an expected failure.
        onError: { target: "failed" },
      },
    },
    loaded: {
      always: [{ guard: "isTerminal", target: "completed" }, { target: "ready" }],
    },
    ready: {
      after: { untilExpiry: { guard: "hasExpiry", target: "expired" } },
      on: { "session.expire": "expired" },
    },
    completed: {},
    expired: {},
    /** Internal: `initPaymentSession` rejects instead of exposing it (doc 25 §6). */
    failed: { type: "final" },
    destroyed: { type: "final" },
  },
});

/** Starts the session machine with the given effects and clock. */
export function startSessionMachine(
  effects: SessionMachineEffects,
  { clock }: { clock: ClockPort },
): SessionActor {
  const actor = createActor(
    machine.provide({
      actors: { loadPaymentMethodList: fromPromise(() => effects.loadPaymentMethodList()) },
    }),
    { clock, input: { now: () => clock.now() } },
  );
  const toSnapshot = (): SessionMachineSnapshot => {
    const { value, context } = actor.getSnapshot();
    return {
      // `loaded` is transient (`always`), so it is never observed.
      state: value === "loaded" ? "loading" : value,
      list: context.list,
      failure: context.failure,
    };
  };
  actor.start();
  return {
    getSnapshot: toSnapshot,
    subscribe(listener) {
      const subscription = actor.subscribe(() => {
        listener(toSnapshot());
      });
      return () => {
        subscription.unsubscribe();
      };
    },
    expire() {
      actor.send({ type: "session.expire" });
    },
    stop() {
      actor.send({ type: "session.destroy" });
      actor.stop();
    },
  };
}
