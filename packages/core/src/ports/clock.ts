// ClockPort: the time source core uses instead of Date and setTimeout.
export type TimerHandle = unknown;

// Compatible with XState's `Clock`, so machines share the same time source.
export interface ClockPort {
  now(): number;
  setTimeout(callback: () => void, ms: number): TimerHandle;
  clearTimeout(handle: TimerHandle): void;
}
