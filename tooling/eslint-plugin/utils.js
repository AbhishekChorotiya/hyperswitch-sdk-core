// Shared AST helpers for the OpenPurchase ESLint rules.
import { posix } from "node:path";

import { ASTUtils, ESLintUtils } from "@typescript-eslint/utils";

const DOCS_URL =
  "https://github.com/AbhishekChorotiya/hyperswitch-web-sdk/blob/main/docs/20-developer-experience.md#2-tooling";

export const createRule = ESLintUtils.RuleCreator(() => DOCS_URL);

export const allowedFilesSchema = {
  type: "object",
  properties: {
    allowedFiles: {
      type: "array",
      items: { type: "string" },
      description: "Globs of files where the pattern is allowed.",
    },
  },
  additionalProperties: false,
};

// A relative glob matches the end of the path, so the result doesn't depend on the run directory.
export function isFileAllowed(filename, globs) {
  const file = filename.replaceAll("\\", "/");
  return globs.some((glob) =>
    posix.matchesGlob(file, glob.startsWith("/") || glob.startsWith("**/") ? glob : `**/${glob}`),
  );
}

export function isGlobalReference(context, node) {
  const variable = ASTUtils.findVariable(context.sourceCode.getScope(node), node);
  return variable === null || variable.defs.length === 0;
}

const WINDOW_NAMES = new Set(["window", "self", "globalThis"]);

export function isWindow(context, node) {
  return (
    node.type === "Identifier" && WINDOW_NAMES.has(node.name) && isGlobalReference(context, node)
  );
}

export function propertyName(context, node) {
  return ASTUtils.getPropertyName(node, context.sourceCode.getScope(node));
}

export function staticValue(context, node) {
  return ASTUtils.getStaticValue(node, context.sourceCode.getScope(node))?.value;
}
