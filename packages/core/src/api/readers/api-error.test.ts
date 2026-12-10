// Tests for readBackendErrorCode.
import { describe, expect, it } from "vitest";

import { readBackendErrorCode } from "./api-error.js";

describe("readBackendErrorCode", () => {
  it("reads the code of a backend error envelope", () => {
    expect(readBackendErrorCode({ error: { code: "IR_08" } })).toBe("IR_08");
  });

  it("tolerates extra fields", () => {
    expect(
      readBackendErrorCode({ error: { code: "HE_02", message: "internal detail" }, extra: 1 }),
    ).toBe("HE_02");
  });

  it("returns undefined for anything that is not an envelope", () => {
    expect(readBackendErrorCode(undefined)).toBeUndefined();
    expect(readBackendErrorCode(null)).toBeUndefined();
    expect(readBackendErrorCode("IR_08")).toBeUndefined();
    expect(readBackendErrorCode({ error: {} })).toBeUndefined();
    expect(readBackendErrorCode({ error: { code: 42 } })).toBeUndefined();
  });
});
