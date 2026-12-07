import * as z from "zod";

import type { ErrorResponseWire } from "../wire/index.js";

/** Backend error envelope reader schema; also exported into `contract-manifest.json`. */
export const errorEnvelopeSchema: z.ZodType<ErrorResponseWire> = z.object({
  error: z.object({ code: z.string() }),
});

/** The backend error code, or `undefined` when the body is not a backend error envelope. */
export function readBackendErrorCode(body: unknown): string | undefined {
  const parsed = errorEnvelopeSchema.safeParse(body);
  return parsed.success ? parsed.data.error.code : undefined;
}
