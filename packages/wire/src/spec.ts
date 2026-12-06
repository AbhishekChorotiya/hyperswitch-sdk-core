// Lookups into the generated backend spec types (`generated/v1.ts`), used by the checks.
import type { components, paths } from "./generated/v1.js";

export type SpecSchemas = components["schemas"];

type Method = "get" | "post";

/** Every `"<method> <path>"` the pinned spec lists, for example `"get /payments/{payment_id}"`. */
export type SpecRoute = {
  [Path in keyof paths]: {
    [M in Method]: paths[Path][M] extends undefined ? never : `${M} ${Path}`;
  }[Method];
}[keyof paths];

/** JSON body of the 200 response of `Method Path`. */
export type SpecResponse<Path extends keyof paths, M extends Method> =
  NonNullable<paths[Path][M]> extends {
    responses: { 200: { content: { "application/json": infer Body } } };
  }
    ? Body
    : never;
