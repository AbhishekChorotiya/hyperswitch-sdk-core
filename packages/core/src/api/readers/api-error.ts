import * as z from "zod";

/** Backend error envelope, read tolerantly (doc 10 §7). */
export interface BackendError {
  readonly code: string;
  /** `error.type`, or `error.error_type` for JSON body parse errors. */
  readonly type: string | undefined;
  readonly message: string | undefined;
}

const errorSchema = z.object({
  error: z.object({
    code: z.string(),
    type: z.string().nullish(),
    error_type: z.string().nullish(),
    message: z.string().nullish(),
  }),
});

/** Returns `undefined` when the body is not a backend error envelope. */
export function readBackendError(body: unknown): BackendError | undefined {
  const parsed = errorSchema.safeParse(body);
  if (!parsed.success) return undefined;
  const { code, type, error_type: errorType, message } = parsed.data.error;
  return { code, type: type ?? errorType ?? undefined, message: message ?? undefined };
}
