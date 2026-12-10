// Minimal `import/resolver` (interface v2) for eslint-plugin-boundaries: resolves NodeNext `.js` specifiers to their `.ts` source.
import { statSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";

export const interfaceVersion = 2;

export function resolve(source, file) {
  if (!source.startsWith(".")) return { found: false };
  const base = resolvePath(dirname(file), source);
  const typescript = base.replace(/\.(m|c)?js(x?)$/, ".$1ts$2");
  const path = [base, typescript].find(isFile);
  return path ? { found: true, path } : { found: false };
}

function isFile(path) {
  return statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
}
