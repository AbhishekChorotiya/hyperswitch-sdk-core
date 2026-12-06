import { defineLibraryConfig } from "@repo/vite-config";

const subpaths = ["public", "errors", "ports", "lib", "api", "domain", "session"];

export default defineLibraryConfig({
  entry: Object.fromEntries(subpaths.map((name) => [`${name}/index`, `src/${name}/index.ts`])),
});
