import * as z from "zod";

import { PAYMENT_STATUSES, type PaymentStatus } from "../../domain/index.js";
import type { EndpointId } from "../http/endpoints.js";
import type { PaymentsResponseWire } from "../wire/index.js";
import { type ContractReporter, issuePath, readEnum } from "./tolerant.js";

// E4 confirm and E5 retrieve (doc 10 §6). Reads only the fields the SDK uses.

/** E4 and E5 reader schema; also exported into `contract-manifest.json`. */
export const paymentSchema: z.ZodType<PaymentsResponseWire> = z.object({
  payment_id: z.string(),
  status: z.string(),
  amount: z.number(),
  currency: z.string(),
  unified_code: z.string().nullish(),
  unified_message: z.string().nullish(),
});

/** The payment after confirm or retrieve. */
export interface PaymentUpdate {
  readonly status: PaymentStatus;
  /** Minor units. */
  readonly amount: number;
  readonly currency: string;
  /** Decline code, the same across connectors (`unified_code`). */
  readonly declineCode?: string;
  /** Customer-safe decline text, already translated (`unified_message`). */
  readonly declineMessage?: string;
}

/** Wire → domain for E4 and E5. Returns `undefined` (and reports) when the response is unusable. */
export function readPayment(
  body: unknown,
  endpoint: EndpointId,
  report: ContractReporter,
): PaymentUpdate | undefined {
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    report({ kind: "schema_mismatch", endpoint, path: issuePath(parsed.error) });
    return undefined;
  }
  const payment = parsed.data;
  return {
    status: readEnum(payment.status, PAYMENT_STATUSES, {
      location: "status",
      fallback: "processing",
      report,
    }),
    amount: payment.amount,
    currency: payment.currency,
    ...(payment.unified_code && { declineCode: payment.unified_code }),
    ...(payment.unified_message && { declineMessage: payment.unified_message }),
  };
}
