import { createConfig, platformNeutral } from "@repo/eslint-config";

export default [
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  { files: ["src/**/*.ts"], ...platformNeutral },
];
