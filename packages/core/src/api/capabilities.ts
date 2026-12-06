/** What a probe can see of a response we already make (doc 28 §5). */
export interface ResponseProbe {
  readonly endpointId: string;
  readonly status: number;
  /** Header names in lower case. */
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

/**
 * One backend feature the SDK may use. Detected from responses first; the backend version
 * (`x-hyperswitch-version`) is only a hint, because self-built backends may not send it.
 */
export interface CapabilityDefinition {
  /** Backend tag where the feature shipped, for the support window and telemetry. */
  readonly sinceVersion?: string;
  /** Returns `true` / `false` once a response proves it, `undefined` when this probe says nothing. */
  readonly detect: (probe: ResponseProbe) => boolean | undefined;
  /** Without it: use an older variant, or switch the feature off. */
  readonly fallback: "variant" | "disable";
  /** Assumed until a probe decides. */
  readonly assumed: boolean;
}

/** Backend features the SDK can detect. A new one is one name here plus one entry below. */
export type CapabilityName = "clientPaymentMethodList" | "resolvedSdkConfig";

/**
 * Every capability, by name. A new one is one entry; `satisfies` makes each entry complete.
 * Remove an entry (and its variant) once the oldest supported backend has it (doc 28 §5).
 */
export const CAPABILITIES: Readonly<Record<CapabilityName, CapabilityDefinition>> = {
  /** `GET /payments/{id}/client` (E1). Older backends only have the account-level list. */
  clientPaymentMethodList: {
    detect: ({ endpointId, status }: ResponseProbe): boolean | undefined =>
      endpointId === "paymentMethodList" ? status !== 404 : undefined,
    fallback: "variant",
    assumed: true,
  },
  /** Backend ask B8: `resolved_configs` filled in the SDK config (E2). */
  resolvedSdkConfig: {
    detect: ({ endpointId, status, body }: ResponseProbe): boolean | undefined =>
      endpointId === "sdkConfig" && status === 200
        ? typeof body === "object" &&
          body !== null &&
          "resolved_configs" in body &&
          body.resolved_configs !== null
        : undefined,
    fallback: "variant",
    assumed: false,
  },
};

/** Capabilities of the backend this session talks to. */
export interface CapabilityRegistry {
  has(name: CapabilityName): boolean;
  /** Feeds a response; returns the capabilities whose value changed. */
  observe(probe: ResponseProbe): readonly CapabilityName[];
  /** `x-hyperswitch-version` from the last response that sent it. */
  readonly backendVersion: string | undefined;
}

/** Creates the registry for one session (one backend). */
export function createCapabilityRegistry(): CapabilityRegistry {
  const known = new Map<CapabilityName, boolean>();
  let backendVersion: string | undefined;
  const names = Object.keys(CAPABILITIES) as CapabilityName[];

  return {
    has: (name) => known.get(name) ?? CAPABILITIES[name].assumed,
    observe(probe) {
      backendVersion = probe.headers["x-hyperswitch-version"] ?? backendVersion;
      const changed: CapabilityName[] = [];
      for (const name of names) {
        const isSupported = CAPABILITIES[name].detect(probe);
        if (isSupported === undefined || isSupported === known.get(name)) continue;
        known.set(name, isSupported);
        changed.push(name);
      }
      return changed;
    },
    get backendVersion() {
      return backendVersion;
    },
  };
}
