import {
  type Backoff,
  retry,
  revealSensitive,
  TimeoutError,
  timeoutSignal,
} from "../../lib/index.js";
import type { ClockPort, HttpPort } from "../../ports/index.js";
import type { Credential } from "../credential.js";
import { type EndpointId, ENDPOINTS, type EndpointSpec } from "./endpoints.js";

/** Who is calling, sent as headers on every call (doc 10 §2). */
export interface ClientInfo {
  readonly version: string;
  readonly source: "hyperswitch-web" | "hyperswitch-rn";
  readonly platform: "web" | "ios" | "android";
  /** Resolved SDK locale (BCP 47); the backend translates `unified_message` with it. */
  readonly locale: string;
  readonly browserName?: string | undefined;
}

/** Any HTTP response. Non-2xx statuses are responses too, not errors. */
export interface ApiResponse {
  readonly status: number;
  /** Header names in lower case. */
  readonly headers: Readonly<Record<string, string>>;
  /** Parsed JSON, or `undefined` for an empty or non-JSON body. */
  readonly body: unknown;
  /** `X-Request-Id` of this call: from the response, else the one we sent. */
  readonly requestId?: string;
}

/** No response arrived: offline, DNS, CORS, or the endpoint's timeout (doc 10 §8). */
export class ApiTransportError extends Error {
  override readonly name = "ApiTransportError";

  constructor(
    readonly reason: "network" | "timeout",
    options?: { cause?: unknown },
  ) {
    super(reason === "timeout" ? "Request timed out" : "Network request failed", options);
  }
}

export interface ApiClientConfig {
  readonly baseUrl: string;
  readonly publishableKey: string;
  readonly credential: Credential;
  readonly client: ClientInfo;
  readonly ports: { readonly http: HttpPort; readonly clock: ClockPort };
  readonly nextId: () => string;
}

/** What one call adds: query parameters, a JSON body (POST) and headers. */
interface CallOptions {
  readonly query?: Readonly<Record<string, string>>;
  readonly body?: object;
  readonly headers?: Readonly<Record<string, string>>;
}

interface ApiClient {
  send(
    endpointId: EndpointId,
    pathParams: Readonly<Record<string, string>>,
    options?: CallOptions,
  ): Promise<ApiResponse>;
}

const RETRY_BACKOFF: Backoff = { initialMs: 300, factor: 2, maxAttempts: 3 };

/**
 * Creates the backend client. Every attempt sends the client headers, the credential and its
 * own `X-Request-Id`, and has its endpoint's timeout. Idempotent calls (GETs) are retried after
 * a network failure, timeout or 5xx: up to 2 more attempts (doc 10 §8). POSTs are never retried;
 * confirm reconciles through E5 instead.
 */
export function createApiClient({
  baseUrl,
  publishableKey,
  credential,
  client,
  ports: { http, clock },
  nextId,
}: ApiClientConfig): ApiClient {
  // Header spellings match `router/src/lib.rs`.
  // SECURITY: the credential goes only into headers, the query or the body (doc 10 §1.2); never
  // into logs.
  const headers: Record<string, string> = {
    "X-Client-Version": client.version,
    "X-Client-Source": client.source,
    "x-client-platform": client.platform,
    "Accept-Language": client.locale,
    ...(client.browserName !== undefined && { "x-browser-name": client.browserName }),
    ...(credential.type === "sdkAuthorization"
      ? { Authorization: revealSensitive(credential.token) }
      : { "api-key": publishableKey }),
  };
  // `client_secret` goes in the JSON body of a POST and in the query of a GET.
  const secret =
    credential.type === "clientSecret"
      ? { client_secret: revealSensitive(credential.clientSecret) }
      : undefined;

  const sendOnce = async (
    endpoint: EndpointSpec,
    request: { url: string; headers: Record<string, string>; body?: string },
  ): Promise<ApiResponse> => {
    const requestId = nextId();
    const timeout = timeoutSignal(endpoint.timeoutMs, { clock });
    let response;
    try {
      response = await http.send({
        ...request,
        method: endpoint.method === "get" ? "GET" : "POST",
        headers: { ...request.headers, "X-Request-Id": requestId },
        signal: timeout.signal,
      });
    } catch (error) {
      const reason = timeout.signal.reason instanceof TimeoutError ? "timeout" : "network";
      throw new ApiTransportError(reason, { cause: error });
    } finally {
      timeout.clear();
    }
    return {
      status: response.status,
      headers: response.headers,
      body: parseJson(response.body),
      requestId: response.headers["x-request-id"] ?? requestId,
    };
  };

  return {
    send(endpointId, pathParams, { query, body, headers: callHeaders } = {}) {
      const endpoint = ENDPOINTS[endpointId];
      const isPost = endpoint.method === "post";
      const request = {
        url: buildUrl(baseUrl, endpoint.path, pathParams, isPost ? query : { ...query, ...secret }),
        headers: {
          ...headers,
          ...callHeaders,
          ...(isPost && { "Content-Type": "application/json" }),
        },
        ...(isPost && { body: JSON.stringify({ ...body, ...secret }) }),
      };
      if (!endpoint.isIdempotent) return sendOnce(endpoint, request);
      return retry(
        async () => {
          const response = await sendOnce(endpoint, request);
          if (response.status >= 500) throw new RetryableStatus(response);
          return response;
        },
        {
          clock,
          backoff: RETRY_BACKOFF,
          shouldRetry: (error) =>
            error instanceof ApiTransportError || error instanceof RetryableStatus,
        },
      ).catch((error: unknown) => {
        // After the last attempt a 5xx is still a response, not an exception.
        if (error instanceof RetryableStatus) return error.response;
        throw error;
      });
    },
  };
}

class RetryableStatus extends Error {
  constructor(readonly response: ApiResponse) {
    super(`HTTP ${response.status}`);
  }
}

function buildUrl(
  baseUrl: string,
  path: string,
  pathParams: Readonly<Record<string, string>>,
  query: Readonly<Record<string, string>> = {},
): string {
  const filled = path.replace(/\{(\w+)\}/g, (...[, name]: string[]) => {
    const value = name === undefined ? undefined : pathParams[name];
    if (value === undefined) throw new Error(`Missing path parameter ${name}`);
    return encodeURIComponent(value);
  });
  const search = Object.entries(query)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
  return `${baseUrl.replace(/\/+$/, "")}${filled}${search ? `?${search}` : ""}`;
}

function parseJson(text: string): unknown {
  if (text === "") return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}
