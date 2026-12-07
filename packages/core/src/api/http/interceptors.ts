import { retry, timeoutSignal, TimeoutError } from "../../lib/async.js";
import type { Backoff } from "../../lib/async.js";
import type { ClockPort } from "../../ports/clock.js";
import type { CapabilityName, CapabilityRegistry } from "../capabilities.js";
import type { Credential } from "../credential.js";
import { ApiTransportError } from "./api-client.js";
import type { ApiCall, ApiResponse, Interceptor } from "./api-client.js";

// One interceptor per HTTP concern (doc 28 §6.3). Header spellings match `router/src/lib.rs`.

/** Who is calling, sent as headers on every call (doc 10 §2). */
export interface ClientInfo {
  readonly version: string;
  readonly source: "hyperswitch-web" | "hyperswitch-rn";
  readonly platform: "web" | "ios" | "android";
  /** Resolved SDK locale (BCP 47); the backend translates `unified_message` with it. */
  readonly locale: string;
  readonly browserName?: string | undefined;
}

const withHeaders = (call: ApiCall, headers: Record<string, string>): ApiCall => ({
  ...call,
  headers: { ...call.headers, ...headers },
});

/** `X-Request-Id` (uuid v7) on every call, for backend correlation (doc 10 §2). */
export function withRequestId(nextId: () => string): Interceptor {
  return (call, next) => next(withHeaders(call, { "X-Request-Id": nextId() }));
}

/**
 * Credential for the session's auth strategy (doc 10 §1.2):
 * - `clientSecret`: `api-key: <pk>` plus `client_secret` in the query
 * - `sdkAuthorization`: `Authorization: <token>`; the backend reads the client secret from it
 *
 * SECURITY: the credential goes only into this call's headers or query; never into logs.
 */
export function withAuthorization(credential: Credential, publishableKey: string): Interceptor {
  return (call, next) => {
    if (credential.type === "sdkAuthorization") {
      return next(withHeaders(call, { Authorization: credential.token }));
    }
    return next({
      ...withHeaders(call, { "api-key": publishableKey }),
      query: { ...call.query, client_secret: credential.clientSecret },
    });
  };
}

/** Client identification and locale headers, sent on every call (doc 10 §2). */
export function withClientHeaders({
  version,
  source,
  platform,
  locale,
  browserName,
}: ClientInfo): Interceptor {
  const headers: Record<string, string> = {
    "X-Client-Version": version,
    "X-Client-Source": source,
    "x-client-platform": platform,
    "Accept-Language": locale,
    ...(browserName !== undefined && { "x-browser-name": browserName }),
  };
  return (call, next) => next(withHeaders(call, headers));
}

/**
 * Aborts a call after its endpoint's timeout (doc 10 §8) and reports it as
 * `ApiTransportError('timeout')`. The caller's own abort still rejects with its reason.
 */
export function withTimeout(clock: ClockPort): Interceptor {
  return async (call, next) => {
    const { signal, clear } = timeoutSignal(call.endpoint.timeoutMs, {
      clock,
      signal: call.signal,
    });
    try {
      return await next({ ...call, signal });
    } catch (error) {
      if (signal.reason instanceof TimeoutError && !call.signal?.aborted) {
        throw new ApiTransportError("timeout", { cause: error });
      }
      throw error;
    } finally {
      clear();
    }
  };
}

const RETRY_BACKOFF: Backoff = { initialMs: 300, factor: 2, maxAttempts: 3 };

/**
 * Retries idempotent calls (GETs) after a network failure, timeout or 5xx: up to 2 more
 * attempts (doc 10 §8). POSTs are never retried here; confirm reconciles through E5 instead.
 */
export function withRetry(clock: ClockPort): Interceptor {
  return (call, next) => {
    if (!call.endpoint.isIdempotent) return next(call);
    return retry(
      async () => {
        const response = await next(call);
        if (response.status >= 500) throw new RetryableStatus(response);
        return response;
      },
      {
        clock,
        signal: call.signal,
        backoff: RETRY_BACKOFF,
        shouldRetry: (error) =>
          error instanceof ApiTransportError || error instanceof RetryableStatus,
      },
    ).catch((error: unknown) => {
      // After the last attempt a 5xx is still a response, not an exception.
      if (error instanceof RetryableStatus) return error.response;
      throw error;
    });
  };
}

class RetryableStatus extends Error {
  constructor(readonly response: ApiResponse) {
    super(`HTTP ${response.status}`);
  }
}

/**
 * Shows every final response to the capability registry (doc 28 §5) and reports capabilities
 * that turned out to be missing, with the backend version when it sent one. Runs outermost, so
 * it sees responses after retries.
 */
export function withCapabilityProbe(
  registry: CapabilityRegistry,
  onMissing: (name: CapabilityName, backendVersion: string | undefined) => void,
): Interceptor {
  return async (call, next) => {
    const response = await next(call);
    const { status, headers, body } = response;
    for (const name of registry.observe({ endpointId: call.endpointId, status, body })) {
      onMissing(name, headers["x-hyperswitch-version"]);
    }
    return response;
  };
}
