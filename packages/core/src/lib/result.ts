import type { HyperError } from "../errors/hyper-error.js";

/** Outcome of an operation that can fail in an expected way (doc 14 §1). */
export type Result<T, E = HyperError> = Ok<T> | Err<E>;

export interface Ok<T> {
  readonly ok: true;
  readonly value: T;
}

export interface Err<E> {
  readonly ok: false;
  readonly error: E;
}

export function ok<T>(value: T): Ok<T> {
  return { ok: true, value };
}

export function err<E>(error: E): Err<E> {
  return { ok: false, error };
}
