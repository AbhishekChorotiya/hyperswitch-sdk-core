import { describe, expect, it } from "vitest";

import { IntegrationError } from "./integration-error.js";

describe("IntegrationError", () => {
  it("carries the code, a docs link and the cause", () => {
    const cause = new Error("inner");
    const error = new IntegrationError("invalid_option", "bad option", { cause });
    expect(error.name).toBe("IntegrationError");
    expect(error.code).toBe("invalid_option");
    expect(error.message).toBe("bad option");
    expect(error.docsUrl).toBe("https://docs.hyperswitch.io/sdk/errors#invalid_option");
    expect(error.cause).toBe(cause);
  });

  it("recognizes instances from another bundle through the global brand", () => {
    // What another copy of the class (CDN bundle vs npm bundle) produces: same brand, different prototype.
    const foreign = Object.defineProperty({}, Symbol.for("hyperswitch.IntegrationError"), {
      value: true,
    });
    expect(foreign instanceof IntegrationError).toBe(true);
    expect(new Error("x") instanceof IntegrationError).toBe(false);
    expect({} instanceof IntegrationError).toBe(false);
  });
});
