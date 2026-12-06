import { createConfig, platformNeutral } from "@repo/eslint-config";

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
];
