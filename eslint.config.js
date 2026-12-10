// Root files only (configs, tooling); each package has its own eslint.config.js.
import { createConfig } from "@repo/eslint-config";

export default [
  { ignores: ["packages/**"] },
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
];
