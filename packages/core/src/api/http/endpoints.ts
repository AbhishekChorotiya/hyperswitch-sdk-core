// Declares every backend endpoint the SDK calls, by id.
export interface EndpointSpec<
  Method extends "get" | "post" = "get" | "post",
  Path extends string = string,
> {
  readonly method: Method;
  readonly path: Path;
  readonly timeoutMs: number;
  // Safe to send again after a network failure or 5xx. Only GETs are.
  readonly isIdempotent: boolean;
}

export const ENDPOINTS: {
  readonly paymentMethodList: EndpointSpec<"get", "/payments/{payment_id}/client">;
  readonly confirmPayment: EndpointSpec<"post", "/payments/{payment_id}/confirm">;
  readonly retrievePayment: EndpointSpec<"get", "/payments/{payment_id}">;
} = {
  // E1
  paymentMethodList: {
    method: "get",
    path: "/payments/{payment_id}/client",
    timeoutMs: 10_000,
    isIdempotent: true,
  },
  // E4
  confirmPayment: {
    method: "post",
    path: "/payments/{payment_id}/confirm",
    timeoutMs: 30_000,
    isIdempotent: false,
  },
  // E5
  retrievePayment: {
    method: "get",
    path: "/payments/{payment_id}",
    timeoutMs: 15_000,
    isIdempotent: true,
  },
};

export type EndpointId = keyof typeof ENDPOINTS;

// Endpoints the pinned spec does not list yet (doc 28 §3.1); must stay optional.
export type EndpointsNotInSpec = never;
