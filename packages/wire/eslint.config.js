// ESLint config for @openpurchase/hyperswitch-wire: base rules plus platform-neutral restrictions.
import { createConfig, platformNeutral } from "@repo/eslint-config";

export default [
  { ignores: ["src/generated/"] },
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  { files: ["src/**/*.ts"], ...platformNeutral },
];
