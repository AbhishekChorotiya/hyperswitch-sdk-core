import { describe, expect, it } from "vitest";

import { decodeBase64Ascii } from "./base64.js";

describe("decodeBase64Ascii", () => {
  it("decodes standard base64", () => {
    expect(decodeBase64Ascii("aGVsbG8=")).toBe("hello");
  });

  it("decodes without padding", () => {
    expect(decodeBase64Ascii("aGVsbG8")).toBe("hello");
  });

  it("decodes URL-safe base64", () => {
    expect(decodeBase64Ascii("fj8-")).toBe("~?>");
    expect(decodeBase64Ascii("Pz8_")).toBe("???");
  });

  it("decodes the empty string", () => {
    expect(decodeBase64Ascii("")).toBe("");
  });

  it("rejects characters outside the alphabet", () => {
    expect(decodeBase64Ascii("aGV%bG8=")).toBeUndefined();
  });

  it("rejects an impossible length", () => {
    expect(decodeBase64Ascii("aGVsb")).toBeUndefined();
  });

  it("rejects bytes outside ASCII", () => {
    // "é" in UTF-8 is 0xC3 0xA9.
    expect(decodeBase64Ascii("w6k=")).toBeUndefined();
  });
});
