// Root files only (configs, tooling). Each package has its own eslint.config.js,
// which ESLint picks up for files inside that package.
import { createConfig } from "@repo/eslint-config";

export default [
  { ignores: ["packages/**"] },
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
];
