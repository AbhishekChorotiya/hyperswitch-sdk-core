import type { ClockPort } from "../ports/clock.js";

/**
 * Exponential schedule: attempt `n` (from 0) waits `initialMs * factor ** n` before the next one.
 * Every loop in core has a maximum (doc 09, T14).
 */
export interface Backoff {
  readonly initialMs: number;
  readonly factor?: number;
  readonly maxAttempts: number;
}

export interface AsyncOptions {
  readonly clock: ClockPort;
  readonly signal?: AbortSignal | undefined;
}

/** Resolves after `ms`. Rejects with `signal.reason` when the signal aborts. */
export function sleep(ms: number, { clock, signal }: AsyncOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = (): void => {
      clock.clearTimeout(handle);
      reject(signal?.reason);
    };
    const handle = clock.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Returns a signal that aborts after `ms`, or earlier when `parent` aborts. */
export function timeoutSignal(ms: number, { clock, signal: parent }: AsyncOptions): AbortSignal {
  const controller = new AbortController();
  const abort = (reason: unknown): void => {
    clock.clearTimeout(handle);
    controller.abort(reason);
  };
  const handle = clock.setTimeout(() => {
    abort(new TimeoutError(ms));
  }, ms);
  if (parent?.aborted) abort(parent.reason);
  else
    parent?.addEventListener(
      "abort",
      () => {
        abort(parent.reason);
      },
      { once: true },
    );
  return controller.signal;
}

/** Abort reason used by {@link timeoutSignal}. */
export class TimeoutError extends Error {
  override readonly name = "TimeoutError";

  constructor(ms: number) {
    super(`Timed out after ${ms} ms`);
  }
}

/**
 * Calls `task` until it resolves, waiting between failed attempts.
 * Rethrows the last error when attempts run out or `shouldRetry` returns false.
 */
export async function retry<T>(
  task: (attempt: number) => Promise<T>,
  options: AsyncOptions & {
    readonly backoff: Backoff;
    readonly shouldRetry?: (error: unknown) => boolean;
  },
): Promise<T> {
  const { backoff, shouldRetry = () => true } = options;
  for (let attempt = 0; ; attempt++) {
    try {
      return await task(attempt);
    } catch (error) {
      const isLastAttempt = attempt + 1 >= backoff.maxAttempts;
      if (isLastAttempt || options.signal?.aborted || !shouldRetry(error)) throw error;
      await sleep(delayFor(backoff, attempt), options);
    }
  }
}

/**
 * Calls `task` until `isDone` accepts its value or attempts run out, and returns the last value.
 * `task` receives the attempt index, so the final attempt can differ (for example `force_sync`).
 */
export async function poll<T>(
  task: (attempt: number) => Promise<T>,
  options: AsyncOptions & {
    readonly backoff: Backoff;
    readonly isDone: (value: T) => boolean;
  },
): Promise<T> {
  const { backoff, isDone } = options;
  for (let attempt = 0; ; attempt++) {
    const value = await task(attempt);
    if (isDone(value) || attempt + 1 >= backoff.maxAttempts) return value;
    await sleep(delayFor(backoff, attempt), options);
  }
}

function delayFor({ initialMs, factor = 1 }: Backoff, attempt: number): number {
  return initialMs * factor ** attempt;
}
