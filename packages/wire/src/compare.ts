// Compares the SDK's hand-written wire types with the generated spec types; `Expect` turns any problem into a compile error.

type Keys<T> = T extends unknown ? keyof T & string : never;
type At<T, Key extends string> = T extends unknown ? (Key extends keyof T ? T[Key] : never) : never;
type Join<Path extends string, Key extends string> = Path extends "" ? Key : `${Path}.${Key}`;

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

export type CheckListed<NotInSpec extends string, Listed extends string> =
  | `not in spec, add it to the NotInSpec list: ${Exclude<NotInSpec, Listed>}`
  | `in spec now, remove it from the NotInSpec list: ${Exclude<Listed, NotInSpec>}`;

export type CheckSchema<Spec, Sdk, Listed extends string> =
  Walk<Spec, Sdk, ""> extends infer Found
    ? Exclude<Found, `missing: ${string}`> | CheckListed<MissingPaths<Found>, Listed>
    : never;

export type Expect<Problems extends never> = Problems;
