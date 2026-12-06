/** Cryptographically secure randomness. Same shape as Web Crypto `getRandomValues`. */
export interface RandomPort {
  /** Fills `array` with random bytes and returns it. */
  getRandomValues<T extends Uint8Array>(array: T): T;
}
