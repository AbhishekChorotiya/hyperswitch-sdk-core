import type { ENDPOINTS, EndpointsNotInSpec } from "@hyperswitch/core/api";

import type { CheckListed, Expect } from "../compare.js";
import type { SpecRoute } from "../spec.js";

// A type parameter, so the conditional distributes: one route per endpoint, not every method
// with every path.
type Route<Endpoint> = Endpoint extends {
  method: infer M extends string;
  path: infer P extends string;
}
  ? `${M} ${P}`
  : never;
type SdkRoute = Route<(typeof ENDPOINTS)[keyof typeof ENDPOINTS]>;

/** Every endpoint the SDK calls exists in the spec with that method, or is listed. */
export type EndpointsCheck = Expect<CheckListed<Exclude<SdkRoute, SpecRoute>, EndpointsNotInSpec>>;
