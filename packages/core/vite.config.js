import { defineLibraryConfig } from "@repo/vite-config";

const subpaths = [
  "public",
  "errors",
  "ports",
  "lib",
  "api",
  "domain",
  "session",
  "telemetry",
  "flags",
  "providers",
];

export default defineLibraryConfig({
  entry: Object.fromEntries(subpaths.map((name) => [`${name}/index`, `src/${name}/index.ts`])),
});
