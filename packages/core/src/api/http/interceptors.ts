import { retry as retryAsync, timeoutSignal, TimeoutError } from "../../lib/async.js";
import type { Backoff } from "../../lib/async.js";
import type { ClockPort } from "../../ports/clock.js";
import type { CapabilityName, CapabilityRegistry } from "../capabilities.js";
import type { Credential } from "../credential.js";
import { ApiTransportError } from "./api-client.js";
import type { ApiCall, ApiResponse, Interceptor } from "./api-client.js";

// One interceptor per HTTP concern (doc 28 §6.3). Header spellings match `router/src/lib.rs`.

const withHeaders = (call: ApiCall, headers: Record<string, string>): ApiCall => ({
  ...call,
  headers: { ...call.headers, ...headers },
});

/** `X-Request-Id` (uuid v7) on every call, for backend correlation (doc 10 §2). */
export function requestId(nextId: () => string): Interceptor {
  return (call, next) => next(withHeaders(call, { "X-Request-Id": nextId() }));
}

/**
 * Credential for the session's auth strategy (doc 10 §1.2):
 * - `clientSecret`: `api-key: <pk>` plus `client_secret` in the query (GET) or body (POST)
 * - `sdkAuthorization`: `Authorization: <token>`; the backend reads the client secret from it
 *
 * SECURITY: the credential goes only into this call's headers, query or body; never into logs.
 */
export function authorization(credential: Credential, publishableKey: string): Interceptor {
  return (call, next) => {
    if (credential.type === "sdkAuthorization") {
      return next(withHeaders(call, { Authorization: credential.token }));
    }
    const withKey = withHeaders(call, { "api-key": publishableKey });
    return next(
      call.endpoint.method === "get"
        ? { ...withKey, query: { ...call.query, client_secret: credential.clientSecret } }
        : { ...withKey, body: { ...call.body, client_secret: credential.clientSecret } },
    );
  };
}

/** Client identification and locale headers, sent on every call (doc 10 §2). */
export function clientHeaders({
  version,
  source,
  platform,
  locale,
  browserName,
}: {
  version: string;
  source: "hyperswitch-web" | "hyperswitch-rn";
  platform: "web" | "ios" | "android";
  /** Resolved SDK locale (BCP 47); the backend translates `unified_message` with it. */
  locale: string;
  browserName?: string | undefined;
}): Interceptor {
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
export function timeout(clock: ClockPort): Interceptor {
  return async (call, next) => {
    const signal = timeoutSignal(call.endpoint.timeoutMs, { clock, signal: call.signal });
    try {
      return await next({ ...call, signal });
    } catch (error) {
      if (signal.reason instanceof TimeoutError && !call.signal?.aborted) {
        throw new ApiTransportError("timeout", { cause: error });
      }
      throw error;
    }
  };
}

const RETRY_BACKOFF: Backoff = { initialMs: 300, factor: 2, maxAttempts: 3 };

/**
 * Retries idempotent calls (GETs) after a network failure, timeout or 5xx: up to 2 more
 * attempts (doc 10 §8). POSTs are never retried here; confirm reconciles through E5 instead.
 */
export function retry(clock: ClockPort, backoff: Backoff = RETRY_BACKOFF): Interceptor {
  return (call, next) => {
    if (!call.endpoint.isIdempotent) return next(call);
    return retryAsync(
      async () => {
        const response = await next(call);
        if (response.status >= 500) throw new RetryableStatus(response);
        return response;
      },
      {
        clock,
        signal: call.signal,
        backoff,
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
export function capabilityProbe(
  registry: CapabilityRegistry,
  onMissing: (name: CapabilityName, backendVersion: string | undefined) => void,
): Interceptor {
  return async (call, next) => {
    const response = await next(call);
    const { status, headers, body } = response;
    for (const name of registry.observe({ endpointId: call.endpointId, status, headers, body })) {
      onMissing(name, headers["x-hyperswitch-version"]);
    }
    return response;
  };
}
