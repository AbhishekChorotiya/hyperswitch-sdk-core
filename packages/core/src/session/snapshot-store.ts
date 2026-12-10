// The session's read-only snapshot store.
import { createStore } from "zustand/vanilla";

import type { SessionSnapshot } from "./snapshot.js";

export interface ReadableStore<T> {
  getState(): T;
  subscribe(listener: (state: T, previous: T) => void): () => void;
}

// The engine is the only writer: `write` stays inside it, only `readable` is handed out.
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
