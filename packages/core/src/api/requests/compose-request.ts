/** Recursive partial of a wire request type. */
export type DeepPartial<T> = T extends readonly unknown[]
  ? T
  : T extends object
    ? { [Key in keyof T]?: DeepPartial<T[Key]> }
    : T;

/**
 * One rule from doc 10 that writes part of a request (doc 28 §4). A new request field is one
 * contributor; removing behaviour is removing it from the list.
 */
export interface RequestContributor<Context, Request> {
  /** Stable id, for conflicts and diagnostics: `browser_info`, `customer_acceptance`, … */
  readonly id: string;
  appliesTo(context: Context): boolean;
  contribute(context: Context): DeepPartial<Request>;
}

/** Two contributors wrote the same key. Always a bug in the contributor list. */
export class RequestConflictError extends Error {
  override readonly name = "RequestConflictError";

  constructor(
    readonly path: string,
    readonly contributorIds: readonly [string, string],
  ) {
    super(`Request key ${path} is written by both ${contributorIds[0]} and ${contributorIds[1]}`);
  }
}

/**
 * Merges the output of every contributor that applies. Objects merge deeply; any other value
 * (including arrays) belongs to exactly one contributor.
 *
 * @throws RequestConflictError when two contributors write the same key
 */
export function composeRequest<Context, Request>(
  contributors: readonly RequestContributor<Context, Request>[],
  context: Context,
): DeepPartial<Request> {
  const result: Record<string, unknown> = {};
  const owners = new Map<string, string>();
  for (const contributor of contributors) {
    if (!contributor.appliesTo(context)) continue;
    merge(result, contributor.contribute(context) as Record<string, unknown>, "", contributor.id);
  }
  return result as DeepPartial<Request>;

  /** Owner of `path`, or of the first leaf below it when `path` is an object. */
  function ownerOf(path: string): string {
    const direct = owners.get(path);
    if (direct !== undefined) return direct;
    for (const [leaf, owner] of owners) if (leaf.startsWith(`${path}.`)) return owner;
    return "unknown";
  }

  function merge(
    target: Record<string, unknown>,
    source: Record<string, unknown>,
    prefix: string,
    owner: string,
  ): void {
    for (const [key, value] of Object.entries(source)) {
      if (value === undefined) continue;
      const path = prefix ? `${prefix}.${key}` : key;
      const existing = target[key];
      if (isPlainObject(value) && (existing === undefined || isPlainObject(existing))) {
        // Objects are merged leaf by leaf, so every leaf has an owner.
        const nested = existing ?? {};
        target[key] = nested;
        merge(nested, value, path, owner);
        continue;
      }
      if (existing !== undefined) {
        throw new RequestConflictError(path, [ownerOf(path), owner]);
      }
      target[key] = value;
      owners.set(path, owner);
    }
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
