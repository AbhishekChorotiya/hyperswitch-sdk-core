import type { WireMethod, WirePath } from "@hyperswitch/wire";

/** How the client calls one backend endpoint (doc 10 §3, §8). */
export interface EndpointSpec<Method extends WireMethod = WireMethod> {
  readonly method: Method;
  readonly path: WirePath<Method>;
  readonly timeoutMs: number;
  /** Safe to send again after a network failure or 5xx. Only GETs are (doc 10 §8). */
  readonly isIdempotent: boolean;
}

/**
 * Every endpoint the SDK calls, by id. Paths are checked against the generated wire types, so a
 * moved endpoint fails to compile here. A new endpoint is one entry.
 */
export const ENDPOINTS: {
  readonly paymentMethodList: EndpointSpec<"get"> & {
    readonly path: "/payments/{payment_id}/client";
  };
  readonly retrievePayment: EndpointSpec<"get"> & { readonly path: "/payments/{payment_id}" };
} = {
  /** E1 */
  paymentMethodList: {
    method: "get",
    path: "/payments/{payment_id}/client",
    timeoutMs: 10_000,
    isIdempotent: true,
  },
  /** E5 */
  retrievePayment: {
    method: "get",
    path: "/payments/{payment_id}",
    timeoutMs: 15_000,
    isIdempotent: true,
  },
};

export type EndpointId = keyof typeof ENDPOINTS;
