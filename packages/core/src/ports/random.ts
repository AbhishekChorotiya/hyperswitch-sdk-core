// RandomPort: cryptographically secure randomness for core.
export interface RandomPort {
  getRandomValues<T extends Uint8Array>(array: T): T;
}
