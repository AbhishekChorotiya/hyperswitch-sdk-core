// Compares the SDK's hand-written wire types with the generated spec types (doc 28 §3).
// A check lists its problems as strings that name the field, for example
// "differs from spec: intent_data.amount". `Expect` turns any problem into a compile error.

type Keys<T> = T extends unknown ? keyof T & string : never;
type At<T, Key extends string> = T extends unknown ? (Key extends keyof T ? T[Key] : never) : never;
type Join<Path extends string, Key extends string> = Path extends "" ? Key : `${Path}.${Key}`;

/**
 * Walks the SDK type. A field is `differs: <path>` when the spec value would not fit it
 * (renamed, retyped, newly nullable), and `missing: <path>` when the spec does not have it.
 * A required SDK field the spec does not have also `differs`: unreleased fields must be optional.
 */
type Walk<Spec, Sdk, Path extends string> = unknown extends Sdk
  ? never // the SDK accepts anything here
  : [Extract<Spec, null | undefined>] extends [Sdk]
    ? WalkValue<NonNullable<Spec>, NonNullable<Sdk>, Path>
    : `differs: ${Path}`;

type WalkValue<Spec, Sdk, Path extends string> = [Sdk] extends [readonly (infer Item)[]]
  ? [Spec] extends [readonly (infer SpecItem)[]]
    ? Walk<SpecItem, Item, `${Path}[]`>
    : `differs: ${Path}`
  : [Sdk] extends [object]
    ? {
        [Key in Keys<Sdk>]: Key extends Keys<Spec>
          ? Walk<At<Spec, Key>, At<Sdk, Key>, Join<Path, Key>>
          : undefined extends At<Sdk, Key>
            ? `missing: ${Join<Path, Key>}`
            : `differs: ${Join<Path, Key>}`;
      }[Keys<Sdk>]
    : [Spec] extends [Sdk]
      ? never
      : `differs: ${Path}`;

type MissingPaths<Found> = Found extends `missing: ${infer Path}` ? Path : never;

/** Keeps a `…NotInSpec` list in step with the spec: what is missing must be listed, and only that. */
export type CheckListed<NotInSpec extends string, Listed extends string> =
  | `not in spec, add it to the NotInSpec list: ${Exclude<NotInSpec, Listed>}`
  | `in spec now, remove it from the NotInSpec list: ${Exclude<Listed, NotInSpec>}`;

/** Problems of one SDK wire type against the spec; `never` when it matches. */
export type CheckSchema<Spec, Sdk, Listed extends string> =
  Walk<Spec, Sdk, ""> extends infer Found
    ? Exclude<Found, `missing: ${string}`> | CheckListed<MissingPaths<Found>, Listed>
    : never;

/** Fails to compile, naming the problem, unless there are no problems. */
export type Expect<Problems extends never> = Problems;
