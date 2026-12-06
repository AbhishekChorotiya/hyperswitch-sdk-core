/** One remote on/off flag (doc 28 §6.4). It only chooses between code that is already shipped. */
export interface FlagDefinition {
  /** Superposition key, under `checkout_sdk.`. */
  readonly key: `checkout_sdk.${string}`;
  /** Used when the backend sends no value or a non-boolean one. */
  readonly isOnByDefault: boolean;
  /** Team or person who removes the flag. */
  readonly owner: string;
  /** ISO date after which the flag is expired and must be removed. */
  readonly removeBy: string;
}

/**
 * Every remote flag, by name. Values come only from the backend's SDK config, never from merchant
 * options. M0 ships none; the first arrive with confirm (M1), for example
 * `confirmEligibilityPreflight`.
 */
export const FLAGS: Readonly<Record<string, FlagDefinition>> = {};

/**
 * Reads flag values from the SDK config's `checkout_sdk.*` values. A missing or non-boolean value
 * falls back to the default; non-boolean values are passed to `reportInvalid` for telemetry.
 */
export function readFlags(
  remote: Readonly<Record<string, unknown>>,
  reportInvalid: (key: string) => void,
): (name: string) => boolean {
  return (name) => {
    const definition = FLAGS[name];
    if (definition === undefined) throw new Error(`Unknown flag ${name}`);
    const value = remote[definition.key];
    if (typeof value === "boolean") return value;
    if (value !== undefined) reportInvalid(definition.key);
    return definition.isOnByDefault;
  };
}

/** Flags past their `removeBy` date (`today` is `YYYY-MM-DD`), for the CI check (doc 28 §6.4). */
export function expiredFlags(today: string): string[] {
  return Object.entries(FLAGS)
    .filter(([, { removeBy }]) => removeBy < today)
    .map(([name]) => name);
}
