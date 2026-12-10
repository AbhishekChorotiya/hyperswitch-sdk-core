// Tests for createSessionEngine's load and error paths.
import { describe, expect, it } from "vitest";

import { IntegrationError } from "../errors/index.js";
import type { HttpRequest, HttpResponse } from "../ports/index.js";
import type { Logger } from "../telemetry/index.js";
import { createSessionEngine, type SessionEngineConfig } from "./create-session-engine.js";

const noopLogger: Logger = {
  log: () => undefined,
  flush: () => undefined,
  destroy: () => undefined,
};

function engineConfig(respond: (request: HttpRequest) => HttpResponse): {
  config: SessionEngineConfig;
  requests: HttpRequest[];
} {
  const requests: HttpRequest[] = [];
  const config: SessionEngineConfig = {
    publishableKey: "pk_snd_123",
    credential: { clientSecret: "pay_123_secret_abc" }, // gitleaks:allow
    apiBaseUrl: "https://api.example.test",
    locale: "en",
    client: { version: "0.0.0", source: "hyperswitch-web", platform: "web" },
    ports: {
      http: {
        send: (request) => {
          requests.push(request);
          return Promise.resolve(respond(request));
        },
      },
      // Timers are collected, never fired: nothing in these tests waits on time.
      clock: { now: () => 1_700_000_000_000, setTimeout: () => 0, clearTimeout: () => undefined },
      device: {
        browserName: () => "Chrome",
        browserInfo: () => ({
          userAgent: "Chrome",
          language: "en",
          colorDepth: 24,
          screenHeight: 900,
          screenWidth: 1440,
          timeZone: 0,
        }),
      },
    },
    nextId: () => "req-1",
    logger: noopLogger,
  };
  return { config, requests };
}

const json = (status: number, body: unknown): HttpResponse => ({
  status,
  headers: {},
  body: JSON.stringify(body),
});

const listBody = (intentOver: object = {}): unknown => ({
  payment_methods_enabled: [
    {
      payment_method: "card",
      payment_method_type: "credit",
      card_networks: ["Visa"],
      customer_acceptance_support: "supported",
    },
  ],
  intent_data: {
    payment_id: "pay_123",
    status: "requires_payment_method",
    amount: 1000,
    ...intentOver,
  },
});

describe("createSessionEngine", () => {
  it("loads E1 and resolves ready, authenticating with the client secret", async () => {
    const { config, requests } = engineConfig(() => json(200, listBody()));
    const result = await createSessionEngine(config);
    if (!result.ok) throw new Error("expected the engine to load");

    const snapshot = result.value.snapshot.getState();
    expect(snapshot.id).toBe("pay_123");
    expect(snapshot.state).toBe("ready");
    expect(snapshot.payment.status).toBe("requires_payment_method");
    expect(snapshot.paymentMethods).toHaveLength(1);

    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.url).toBe(
      "https://api.example.test/payments/pay_123/client?client_secret=pay_123_secret_abc", // gitleaks:allow
    );
    expect(request?.headers["api-key"]).toBe("pk_snd_123");
    expect(request?.headers["X-Request-Id"]).toBe("req-1");
    expect(request?.headers["X-Client-Source"]).toBe("hyperswitch-web");
    expect(request?.headers["Accept-Language"]).toBe("en");
    expect(request?.headers["x-browser-name"]).toBe("Chrome");

    result.value.destroy();
  });

  it("resolves completed for a payment in a terminal status", async () => {
    const { config } = engineConfig(() => json(200, listBody({ status: "succeeded" })));
    const result = await createSessionEngine(config);
    if (!result.ok) throw new Error("expected the engine to load");
    expect(result.value.snapshot.getState().state).toBe("completed");
    result.value.destroy();
  });

  it("resolves expired with an empty snapshot when the backend says IR_08", async () => {
    const { config } = engineConfig(() => json(400, { error: { code: "IR_08" } }));
    const result = await createSessionEngine(config);
    if (!result.ok) throw new Error("an expired session still resolves");
    expect(result.value.snapshot.getState()).toEqual({
      id: "pay_123",
      state: "expired",
      payment: { id: "pay_123", status: "expired", amount: 0, kind: "payment" },
      paymentMethods: [],
    });
    result.value.destroy();
  });

  it("returns the OpenPurchaseError for an unexpected backend response", async () => {
    const { config } = engineConfig(() => json(400, "nonsense"));
    const result = await createSessionEngine(config);
    if (result.ok) throw new Error("expected a failure");
    expect(result.error.code).toBe("api_unexpected_response");
    expect(result.error.requestId).toBe("req-1");
  });

  it("throws IntegrationError when the backend rejects the publishable key", async () => {
    const { config } = engineConfig(() => json(401, { error: { code: "IR_01" } }));
    await expect(createSessionEngine(config)).rejects.toMatchObject({
      name: "IntegrationError",
      code: "invalid_publishable_key",
    });
    await expect(createSessionEngine(config)).rejects.toBeInstanceOf(IntegrationError);
  });
});
