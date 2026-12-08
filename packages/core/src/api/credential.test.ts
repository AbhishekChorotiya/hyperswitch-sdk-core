import { describe, expect, it } from "vitest";

import { IntegrationError } from "../errors/index.js";
import { parseCredential } from "./credential.js";

const KEY = { publishableKey: "pk_snd_123" };

// base64 of `key=value` pairs joined by `,`; the plaintext is in each test name's comment.
const TOKENS = {
  // payment_id=pay_1,client_secret=pay_1_secret_abc,profile_id=pr_1,publishable_key=pk_snd_123
  good: "cGF5bWVudF9pZD1wYXlfMSxjbGllbnRfc2VjcmV0PXBheV8xX3NlY3JldF9hYmMscHJvZmlsZV9pZD1wcl8xLHB1Ymxpc2hhYmxlX2tleT1wa19zbmRfMTIz",
  // same fields with spaces around `=` and `,`
  spaced:
    "cGF5bWVudF9pZCA9IHBheV8xICwgY2xpZW50X3NlY3JldCA9IHBheV8xX3NlY3JldF9hYmMgLCBwcm9maWxlX2lkID0gcHJfMSAsIHB1Ymxpc2hhYmxlX2tleT1wa19zbmRfMTIz",
  // publishable_key=pk_snd_other
  wrongKey:
    "cGF5bWVudF9pZD1wYXlfMSxjbGllbnRfc2VjcmV0PXBheV8xX3NlY3JldF9hYmMscHJvZmlsZV9pZD1wcl8xLHB1Ymxpc2hhYmxlX2tleT1wa19zbmRfb3RoZXI=",
  // no profile_id
  noProfile:
    "cGF5bWVudF9pZD1wYXlfMSxjbGllbnRfc2VjcmV0PXBheV8xX3NlY3JldF9hYmMscHVibGlzaGFibGVfa2V5PXBrX3NuZF8xMjM=", // gitleaks:allow
  // client_secret=pay_77_secret_abc,profile_id=pr_1,publishable_key=pk_snd_123 (no payment_id)
  noPaymentId:
    "Y2xpZW50X3NlY3JldD1wYXlfNzdfc2VjcmV0X2FiYyxwcm9maWxlX2lkPXByXzEscHVibGlzaGFibGVfa2V5PXBrX3NuZF8xMjM=",
  // justonefield
  noSeparator: "anVzdG9uZWZpZWxk",
};

describe("parseCredential with clientSecret", () => {
  it("extracts the payment id", () => {
    const credential = parseCredential({ clientSecret: "pay_123_secret_abc" }, KEY); // gitleaks:allow
    expect(credential).toEqual({
      type: "clientSecret",
      paymentId: "pay_123",
      clientSecret: "pay_123_secret_abc", // gitleaks:allow
    });
  });

  it("splits on the last _secret_, like the backend", () => {
    expect(parseCredential({ clientSecret: "pay_a_secret_b_secret_c" }, KEY).paymentId).toBe(
      "pay_a_secret_b",
    );
  });

  it("rejects v2 client secrets", () => {
    expect(() => parseCredential({ clientSecret: "cs_live_abc" }, KEY)).toThrow(IntegrationError);
  });

  it("rejects a malformed client secret", () => {
    expect(() => parseCredential({ clientSecret: "pay_123" }, KEY)).toThrow(IntegrationError);
  });
});

describe("parseCredential with sdkAuthorization", () => {
  it("parses a valid token", () => {
    const credential = parseCredential({ sdkAuthorization: TOKENS.good }, KEY);
    expect(credential).toEqual({
      type: "sdkAuthorization",
      paymentId: "pay_1",
      token: TOKENS.good,
    });
  });

  it("trims spaces around keys and values", () => {
    expect(parseCredential({ sdkAuthorization: TOKENS.spaced }, KEY).paymentId).toBe("pay_1");
  });

  it("falls back to the client secret for the payment id", () => {
    expect(parseCredential({ sdkAuthorization: TOKENS.noPaymentId }, KEY).paymentId).toBe("pay_77");
  });

  it("rejects a token made for another publishable key", () => {
    expect(() => parseCredential({ sdkAuthorization: TOKENS.wrongKey }, KEY)).toThrow(
      /different publishable key/,
    );
  });

  it("rejects tokens with missing fields, bad pairs or bad base64", () => {
    for (const token of [TOKENS.noProfile, TOKENS.noSeparator, "%%%"]) {
      expect(() => parseCredential({ sdkAuthorization: token }, KEY)).toThrow(IntegrationError);
    }
  });
});

describe("parseCredential input shape", () => {
  it("requires exactly one of clientSecret and sdkAuthorization", () => {
    expect(() => parseCredential({}, KEY)).toThrow(IntegrationError);
    expect(() =>
      parseCredential({ clientSecret: "pay_1_secret_a", sdkAuthorization: TOKENS.good }, KEY),
    ).toThrow(IntegrationError);
  });
});
