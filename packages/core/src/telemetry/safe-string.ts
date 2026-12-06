import type { Sensitive } from "../lib/sensitive.js";
import type { TelemetryCatalog, TelemetryEventName } from "./catalog.js";
import { redactString } from "./redact.js";

declare const safeBrand: unique symbol;

/** A string that went through the scrubber, produced only by {@link safe} (doc 08 §6). */
export type SafeString = string & { readonly [safeBrand]: true };

// Intersecting with this rejects `Sensitive<T>`: its brand key would have to be `never`.
type NotSensitive = { readonly [Key in keyof Sensitive<object>]?: never };

/**
 * Scrubs `value` and marks it as safe for telemetry.
 *
 * SECURITY: every call is a place where free text enters telemetry; review that the input is
 * an identifier or enum-like value, never form data. `Sensitive` values do not compile.
 */
export function safe(value: string & NotSensitive): SafeString {
  return redactString(value) as SafeString;
}

// Plain `string` attributes need a SafeString; literal unions, numbers and booleans pass as is.
type SafeValue<T> = string extends T
  ? SafeString
  : T extends readonly (infer Item)[]
    ? readonly SafeValue<Item>[]
    : T & NotSensitive;

/**
 * Attributes of event `Name` as the logger accepts them: catalog literals, numbers, booleans
 * and {@link SafeString}, never raw strings or `Sensitive` values (doc 08 §6, layer 1).
 */
export type SafeAttributes<Name extends TelemetryEventName> = {
  readonly [Key in keyof TelemetryCatalog[Name]]: SafeValue<TelemetryCatalog[Name][Key]>;
};
