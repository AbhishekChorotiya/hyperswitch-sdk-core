declare const sensitiveBrand: unique symbol;

/**
 * A value that holds card data, a credential or PII. Compile-time marker only.
 *
 * SECURITY: sensitive values must never reach the host page, telemetry, errors, URLs or
 * storage (doc 09 §4). Host-link messages are typed with {@link NoSensitive}.
 */
export type Sensitive<T> = T & { readonly [sensitiveBrand]: true };

/** Marks a value as {@link Sensitive}. Returns the same value. */
export function markSensitive<T>(value: T): Sensitive<T> {
  return value as Sensitive<T>;
}

/** `T` when no part of it is {@link Sensitive}; otherwise `never`. */
export type NoSensitive<T> = true extends ContainsSensitive<T> ? never : T;

type ContainsSensitive<T> = T extends { readonly [sensitiveBrand]: true }
  ? true
  : T extends (...args: never[]) => unknown
    ? false
    : T extends object
      ? { [K in keyof T]-?: ContainsSensitive<T[K]> }[keyof T] extends false
        ? false
        : true
      : false;
