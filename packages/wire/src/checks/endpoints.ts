import type { ENDPOINTS, EndpointsNotInSpec } from "@hyperswitch/core/api";

import type { CheckListed, Expect } from "../compare.js";
import type { SpecRoute } from "../spec.js";

type Endpoint = (typeof ENDPOINTS)[keyof typeof ENDPOINTS];
type SdkRoute = Endpoint extends unknown ? `${Endpoint["method"]} ${Endpoint["path"]}` : never;

/** Every endpoint the SDK calls exists in the spec with that method, or is listed. */
export type EndpointsCheck = Expect<CheckListed<Exclude<SdkRoute, SpecRoute>, EndpointsNotInSpec>>;
