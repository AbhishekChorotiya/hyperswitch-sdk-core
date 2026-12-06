/** Opaque timer id returned by {@link ClockPort.setTimeout}. */
export type TimerHandle = unknown;

/**
 * Time source for core. Compatible with XState's `Clock`, so machines use the same time
 * (fake time in tests, app-state-aware time on React Native).
 */
export interface ClockPort {
  /** Milliseconds since the Unix epoch. */
  now(): number;
  setTimeout(callback: () => void, ms: number): TimerHandle;
  clearTimeout(handle: TimerHandle): void;
}
