import type * as z from "zod";

import { type EndpointId, ENDPOINTS } from "./http/endpoints.js";
import { errorEnvelopeSchema } from "./readers/api-error.js";
import { paymentSchema } from "./readers/payment.js";
import { paymentMethodListSchema } from "./readers/payment-method-list.js";

/**
 * What the SDK reads from each endpoint (doc 28 §7). `scripts/contract-manifest.js` turns this
 * into `packages/wire/contract-manifest.json`, which filters backend spec diffs down to the
 * fields that affect the SDK. Add the reader schema of every new endpoint here.
 */
export const CONTRACT: {
  readonly endpoints: typeof ENDPOINTS;
  readonly readers: Readonly<Partial<Record<EndpointId, z.ZodType>>>;
  readonly errorEnvelope: z.ZodType;
} = {
  endpoints: ENDPOINTS,
  readers: {
    paymentMethodList: paymentMethodListSchema,
    confirmPayment: paymentSchema,
    retrievePayment: paymentSchema,
  },
  errorEnvelope: errorEnvelopeSchema,
};
