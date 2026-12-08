declare const sensitiveBrand: unique symbol;

/**
 * A value that holds card data, a credential or PII. Compile-time marker only.
 *
 * SECURITY: sensitive values must never reach the host page, telemetry, errors, URLs or
 * storage (doc 09 §4). Host-link messages are typed with {@link NoSensitive}. Opaque, so it
 * cannot be used as a plain `T` without {@link revealSensitive}.
 */
export interface Sensitive<T> {
  readonly [sensitiveBrand]: T;
}

/** Marks a value as {@link Sensitive}. Returns the same value. */
export function markSensitive<T>(value: T): Sensitive<T> {
  return value as unknown as Sensitive<T>;
}

/** SECURITY: only where the value leaves the SDK on purpose, such as the backend request. */
export function revealSensitive<T>(value: Sensitive<T>): T {
  return value as unknown as T;
}

/** `T` when no part of it is {@link Sensitive}; otherwise `never`. */
export type NoSensitive<T> = true extends ContainsSensitive<T> ? never : T;

type ContainsSensitive<T> =
  T extends Sensitive<unknown>
    ? true
    : T extends (...args: never[]) => unknown
      ? false
      : // Arrays by element: a mapped array type keeps `length: number`, which is not `false`.
        T extends readonly (infer Item)[]
        ? ContainsSensitive<Item>
        : T extends object
          ? { [K in keyof T]-?: ContainsSensitive<T[K]> }[keyof T] extends false
            ? false
            : true
          : false;
