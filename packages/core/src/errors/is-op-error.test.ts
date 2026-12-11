// Tests for isOpError's runtime shape check.
import { describe, expect, it } from "vitest";

import { IntegrationError } from "./integration-error.js";
import { isOpError } from "./is-op-error.js";

describe("isOpError", () => {
  it("accepts a plain object whose type matches its code", () => {
    expect(isOpError({ type: "network_error", code: "network_timeout", message: "x" })).toBe(true);
  });

  it("rejects a type that does not match the code", () => {
    expect(isOpError({ type: "card_error", code: "network_timeout", message: "x" })).toBe(false);
  });

  it("rejects unknown codes and missing fields", () => {
    expect(isOpError({ type: "api_error", code: "not_a_code", message: "x" })).toBe(false);
    expect(isOpError({ type: "api_error", code: "internal_error" })).toBe(false);
  });

  it("rejects Error instances, including IntegrationError", () => {
    expect(isOpError(new Error("x"))).toBe(false);
    expect(isOpError(new IntegrationError("invalid_option", "x"))).toBe(false);
  });

  it("rejects primitives and null", () => {
    expect(isOpError(null)).toBe(false);
    expect(isOpError("session_expired")).toBe(false);
    expect(isOpError(undefined)).toBe(false);
  });
});
