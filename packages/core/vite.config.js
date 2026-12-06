import { defineLibraryConfig } from "@repo/vite-config";

export default defineLibraryConfig({
  entry: {
    "public/index": "src/public/index.ts",
    "errors/index": "src/errors/index.ts",
    "ports/index": "src/ports/index.ts",
    "lib/index": "src/lib/index.ts",
  },
});
