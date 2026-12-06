import { v7 } from "uuid";

import type { ClockPort } from "../ports/clock.js";
import type { RandomPort } from "../ports/random.js";

/**
 * Creates a uuid v7 generator (used for `X-Request-Id`, flow ids and session ids).
 * Time and randomness come from ports, so ids are deterministic in tests and need no
 * polyfill on React Native.
 */
export function createIdGenerator({
  clock,
  random,
}: {
  clock: ClockPort;
  random: RandomPort;
}): () => string {
  return () => v7({ msecs: clock.now(), random: random.getRandomValues(new Uint8Array(16)) });
}
