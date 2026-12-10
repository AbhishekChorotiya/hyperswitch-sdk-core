// Tests for isHyperError's runtime shape check.
import { describe, expect, it } from "vitest";

import { IntegrationError } from "./integration-error.js";
import { isHyperError } from "./is-hyper-error.js";

describe("isHyperError", () => {
  it("accepts a plain object whose type matches its code", () => {
    expect(isHyperError({ type: "network_error", code: "network_timeout", message: "x" })).toBe(
      true,
    );
  });

  it("rejects a type that does not match the code", () => {
    expect(isHyperError({ type: "card_error", code: "network_timeout", message: "x" })).toBe(false);
  });

  it("rejects unknown codes and missing fields", () => {
    expect(isHyperError({ type: "api_error", code: "not_a_code", message: "x" })).toBe(false);
    expect(isHyperError({ type: "api_error", code: "internal_error" })).toBe(false);
  });

  it("rejects Error instances, including IntegrationError", () => {
    expect(isHyperError(new Error("x"))).toBe(false);
    expect(isHyperError(new IntegrationError("invalid_option", "x"))).toBe(false);
  });

  it("rejects primitives and null", () => {
    expect(isHyperError(null)).toBe(false);
    expect(isHyperError("session_expired")).toBe(false);
    expect(isHyperError(undefined)).toBe(false);
  });
});
