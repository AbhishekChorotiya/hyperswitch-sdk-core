import { createStore } from "zustand/vanilla";

import type { SessionSnapshot } from "./snapshot.js";

/** Read-only view of the snapshot store, for every reader (doc 06 §3). */
export interface ReadableStore<T> {
  getState(): T;
  /** Calls `listener` after every change. Returns a function that removes it. */
  subscribe(listener: (state: T, previous: T) => void): () => void;
}

/**
 * The session's snapshot store. The engine is its only writer (doc 06 §1, single writer):
 * `write` stays inside the engine and only `readable` is handed out.
 */
export function createSnapshotStore(initial: SessionSnapshot): {
  readonly readable: ReadableStore<SessionSnapshot>;
  write(next: SessionSnapshot): void;
} {
  const store = createStore<SessionSnapshot>()(() => Object.freeze(initial));
  return {
    readable: { getState: store.getState, subscribe: store.subscribe },
    write(next) {
      // Replace, never merge: a snapshot is always complete and frozen.
      store.setState(Object.freeze(next), true);
    },
  };
}
