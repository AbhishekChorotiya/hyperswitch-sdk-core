import { defineLibraryConfig } from "@repo/vite-config";

const subpaths = ["public", "ports", "lib", "api", "session", "telemetry"];

export default defineLibraryConfig({
  entry: Object.fromEntries(subpaths.map((name) => [`${name}/index`, `src/${name}/index.ts`])),
});
