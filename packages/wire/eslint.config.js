import { createConfig, platformNeutral } from "@repo/eslint-config";

export default [
  { ignores: ["src/generated/"] },
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  { files: ["src/**/*.ts"], ...platformNeutral },
];
