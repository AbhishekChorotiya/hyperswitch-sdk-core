// Tests for isOpenPurchaseError's runtime shape check.
import { describe, expect, it } from "vitest";

import { IntegrationError } from "./integration-error.js";
import { isOpenPurchaseError } from "./is-open-purchase-error.js";

describe("isOpenPurchaseError", () => {
  it("accepts a plain object whose type matches its code", () => {
    expect(
      isOpenPurchaseError({ type: "network_error", code: "network_timeout", message: "x" }),
    ).toBe(true);
  });

  it("rejects a type that does not match the code", () => {
    expect(isOpenPurchaseError({ type: "card_error", code: "network_timeout", message: "x" })).toBe(
      false,
    );
  });

  it("rejects unknown codes and missing fields", () => {
    expect(isOpenPurchaseError({ type: "api_error", code: "not_a_code", message: "x" })).toBe(
      false,
    );
    expect(isOpenPurchaseError({ type: "api_error", code: "internal_error" })).toBe(false);
  });

  it("rejects Error instances, including IntegrationError", () => {
    expect(isOpenPurchaseError(new Error("x"))).toBe(false);
    expect(isOpenPurchaseError(new IntegrationError("invalid_option", "x"))).toBe(false);
  });

  it("rejects primitives and null", () => {
    expect(isOpenPurchaseError(null)).toBe(false);
    expect(isOpenPurchaseError("session_expired")).toBe(false);
    expect(isOpenPurchaseError(undefined)).toBe(false);
  });
});
