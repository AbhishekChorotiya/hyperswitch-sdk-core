// Tests for readEnum and issuePath.
import { describe, expect, it } from "vitest";
import * as z from "zod";

import { type ContractIssue, issuePath, readEnum } from "./tolerant.js";

describe("readEnum", () => {
  it("returns a known value without reporting", () => {
    const issues: ContractIssue[] = [];
    const value = readEnum("b", ["a", "b"], {
      location: "loc",
      fallback: undefined,
      report: (issue) => issues.push(issue),
    });
    expect(value).toBe("b");
    expect(issues).toEqual([]);
  });

  it("falls back on an unknown value and reports it", () => {
    const issues: ContractIssue[] = [];
    const value = readEnum("new_thing", ["a", "b"], {
      location: "intent_data.status",
      fallback: "a",
      report: (issue) => issues.push(issue),
    });
    expect(value).toBe("a");
    expect(issues).toEqual([
      { kind: "unknown_value", location: "intent_data.status", value: "new_thing" },
    ]);
  });
});

describe("issuePath", () => {
  it("joins the first issue path with dots", () => {
    const parsed = z.object({ a: z.object({ b: z.string() }) }).safeParse({ a: { b: 1 } });
    if (parsed.success) throw new Error("expected a parse failure");
    expect(issuePath(parsed.error)).toBe("a.b");
  });

  it("is empty for a top-level issue", () => {
    const parsed = z.string().safeParse(1);
    if (parsed.success) throw new Error("expected a parse failure");
    expect(issuePath(parsed.error)).toBe("");
  });
});
