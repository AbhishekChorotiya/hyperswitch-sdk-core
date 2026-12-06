import { boundaries, createConfig, platformNeutral } from "@repo/eslint-config";

const lowerLayers = ["public", "errors", "lib", "ports", "domain"];

export default [
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  { files: ["src/**/*.ts"], ...platformNeutral },
  {
    // Anti-corruption layer (doc 28 §2): only `src/api` knows the backend's wire format.
    files: ["src/**/*.ts"],
    ignores: ["src/api/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@hyperswitch/wire",
              message: "Only src/api may use wire types; use domain types (doc 28 §2).",
            },
          ],
        },
      ],
    },
  },
  // Layers (doc 02 §5, doc 03 §5). `@hyperswitch/wire` is a package import, limited to src/api
  // by the rule above.
  boundaries({
    rootPath: import.meta.dirname,
    elements: {
      public: "src/public",
      errors: "src/errors",
      lib: "src/lib",
      ports: "src/ports",
      domain: "src/domain",
      api: "src/api",
      telemetry: "src/telemetry",
      // Capability interfaces (secure input, next-action presenter, wallets) and the remote
      // flag registry: features built on the lower layers, used by the session.
      providers: "src/providers",
      flags: "src/flags",
      session: "src/session",
    },
    rules: {
      ...Object.fromEntries(lowerLayers.map((layer) => [layer, lowerLayers])),
      api: lowerLayers,
      telemetry: ["lib", "ports", "errors"],
      providers: lowerLayers,
      flags: lowerLayers,
      session: [...lowerLayers, "api", "telemetry", "providers", "flags"],
    },
    policies: [
      {
        // TelemetryTransportPort sends a TelemetryBatch, a plain data shape defined next to the
        // logger. Type-only, so it adds no runtime dependency from ports to telemetry.
        from: { element: { type: "ports" } },
        allow: {
          to: { element: { type: "telemetry", fileInternalPath: "record.ts" } },
          dependency: { kind: "type" },
        },
      },
    ],
  }),
];
