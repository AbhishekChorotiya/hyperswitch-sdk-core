import type * as z from "zod";

/** A response did not match what the SDK expects (doc 28 §3). Values are never included. */
export type ContractIssue =
  | { readonly kind: "schema_mismatch"; readonly endpoint: string; readonly path: string }
  | { readonly kind: "unknown_value"; readonly location: string; readonly value: string };

/** Receives contract issues, for `contract.*` telemetry. */
export type ContractReporter = (issue: ContractIssue) => void;

/**
 * Reads an enum value the backend may extend. Unknown values return `fallback` and are reported
 * as `contract.unknown_value` (doc 28 §3).
 */
export function readEnum<Value extends string, Fallback>(
  value: string,
  known: readonly Value[],
  {
    location,
    fallback,
    report,
  }: { location: string; fallback: Fallback; report: ContractReporter },
): Value | Fallback {
  if ((known as readonly string[]).includes(value)) return value as Value;
  report({ kind: "unknown_value", location, value });
  return fallback;
}

/** First issue path of a failed parse, like `intent_data.amount`. No values. */
export function issuePath(error: z.ZodError): string {
  return error.issues[0]?.path.join(".") ?? "";
}
