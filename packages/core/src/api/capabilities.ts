import type { EndpointId } from "./http/endpoints.js";
import { readBackendErrorCode } from "./readers/api-error.js";

/** What a probe can see of a response we already make (doc 28 §5). */
interface ResponseProbe {
  readonly endpointId: EndpointId;
  readonly status: number;
  readonly body: unknown;
}

/**
 * One backend feature the SDK may use. Detected from responses first; the backend version
 * (`x-hyperswitch-version`) is only a hint, because self-built backends may not send it.
 */
interface CapabilityDefinition {
  /** Returns `true` / `false` once a response proves it, `undefined` when this probe says nothing. */
  readonly detect: (probe: ResponseProbe) => boolean | undefined;
}

/** Backend features the SDK can detect. A new one is one name here plus one entry below. */
export type CapabilityName = "clientPaymentMethodList";

/**
 * Every capability, by name. Remove an entry (and its variant) once the oldest supported backend
 * has it (doc 28 §5).
 */
const CAPABILITIES: Readonly<Record<CapabilityName, CapabilityDefinition>> = {
  /**
   * `GET /payments/{id}/client` (E1). Older backends only have the account-level list. A route
   * the backend does not know answers 404 without the error envelope; `HE_02` (payment not
   * found) is a 404 with it.
   */
  clientPaymentMethodList: {
    // Every endpoint is E1 for now; check `endpointId` once there are more.
    detect: ({ status, body }) => !(status === 404 && readBackendErrorCode(body) === undefined),
  },
};

/** Capabilities of the backend this session talks to. */
export interface CapabilityRegistry {
  /** Feeds a response; returns the capabilities it proved missing for the first time. */
  observe(probe: ResponseProbe): readonly CapabilityName[];
}

/** Creates the registry for one session (one backend). */
export function createCapabilityRegistry(): CapabilityRegistry {
  const known = new Map<CapabilityName, boolean>();
  const names = Object.keys(CAPABILITIES) as CapabilityName[];

  return {
    observe(probe) {
      const lost: CapabilityName[] = [];
      for (const name of names) {
        const isSupported = CAPABILITIES[name].detect(probe);
        if (isSupported === undefined) continue;
        if (!isSupported && known.get(name) !== false) lost.push(name);
        known.set(name, isSupported);
      }
      return lost;
    },
  };
}
