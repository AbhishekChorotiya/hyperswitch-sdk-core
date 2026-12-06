import * as z from "zod";

/** One remote flag (doc 28 §6.4). It only chooses between code that is already shipped. */
export interface FlagDefinition<Value> {
  /** Superposition key, under `checkout_sdk.`. */
  readonly key: `checkout_sdk.${string}`;
  readonly schema: z.ZodType<Value>;
  /** Used when the backend sends no value or an invalid one. */
  readonly defaultValue: Value;
  /** Team or person who removes the flag. */
  readonly owner: string;
  /** ISO date after which the flag is reported as expired and must be removed. */
  readonly removeBy: string;
}

/**
 * Every remote flag, by name. Values come only from the backend's SDK config, never from
 * merchant options. M0 ships the registry empty; the first flags arrive with confirm (M1),
 * for example `confirm.eligibilityPreflight`.
 */
export const FLAGS: FlagMap = {};

/** Flag name → value type. Add one line per flag, plus its entry in {@link FLAGS}. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface FlagValues {}

type FlagMap = { readonly [Name in keyof FlagValues]: FlagDefinition<FlagValues[Name]> };
export type FlagName = keyof FlagValues;
type FlagValue<Name extends FlagName> = FlagValues[Name];

/** Flag values for one session. */
export interface FlagReader {
  get<Name extends FlagName>(name: Name): FlagValue<Name>;
}

/** Why a remote value was ignored (reported as telemetry by the caller). */
export interface FlagIssue {
  readonly key: string;
  readonly reason: "invalid_value";
}

/**
 * Reads flag values from the SDK config's `checkout_sdk.*` defaults. Invalid values fall back
 * to the default and are reported; unknown keys are ignored.
 */
export function readFlags(
  remote: Readonly<Record<string, unknown>>,
  report: (issue: FlagIssue) => void,
  definitions: Readonly<Record<string, FlagDefinition<unknown>>> = FLAGS,
): FlagReader {
  const values = new Map<string, unknown>();
  for (const [name, definition] of Object.entries(definitions)) {
    if (!Object.hasOwn(remote, definition.key)) {
      values.set(name, definition.defaultValue);
      continue;
    }
    const parsed = definition.schema.safeParse(remote[definition.key]);
    if (!parsed.success) report({ key: definition.key, reason: "invalid_value" });
    values.set(name, parsed.success ? parsed.data : definition.defaultValue);
  }
  return {
    get: <Name extends FlagName>(name: Name) => values.get(name) as FlagValue<Name>,
  };
}

/** Flags past their `removeBy` date, for the lint/CI check (doc 28 §6.4). */
export function expiredFlags(
  today: string,
  definitions: Readonly<Record<string, FlagDefinition<unknown>>> = FLAGS,
): string[] {
  return Object.entries(definitions)
    .filter(([, definition]) => definition.removeBy < today)
    .map(([name]) => name);
}

/** Schema helper for boolean kill switches, the most common flag. */
export const booleanFlag: z.ZodBoolean = z.boolean();
