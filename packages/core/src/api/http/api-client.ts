import type { HttpPort } from "../../ports/http.js";
import type { EndpointId, EndpointSpec } from "./endpoints.js";
import { ENDPOINTS } from "./endpoints.js";

/** One backend call as it moves through the interceptor chain. Interceptors return copies. */
export interface ApiCall {
  readonly endpointId: EndpointId;
  readonly endpoint: EndpointSpec;
  readonly pathParams: Readonly<Record<string, string>>;
  readonly query: Readonly<Record<string, string>>;
  readonly headers: Readonly<Record<string, string>>;
  /** JSON body for POST. */
  readonly body?: Readonly<Record<string, unknown>>;
  readonly signal?: AbortSignal | undefined;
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

/**
 * Wraps a call: may change it before `next` and the response after (doc 28 §6.3).
 * Headers, auth, retries and timeouts are each one interceptor.
 */
export type Interceptor = (
  call: ApiCall,
  next: (call: ApiCall) => Promise<ApiResponse>,
) => Promise<ApiResponse>;

export interface ApiClient {
  send(
    endpointId: EndpointId,
    params: Pick<ApiCall, "pathParams"> & Partial<Pick<ApiCall, "query" | "body" | "signal">>,
  ): Promise<ApiResponse>;
}

/**
 * Creates the backend client. Interceptors run in order: the first one sees the call first and
 * the response last.
 */
export function createApiClient({
  baseUrl,
  http,
  interceptors,
}: {
  baseUrl: string;
  http: HttpPort;
  interceptors: readonly Interceptor[];
}): ApiClient {
  const transport = async (call: ApiCall): Promise<ApiResponse> => {
    let response;
    try {
      response = await http.send({
        method: call.endpoint.method === "get" ? "GET" : "POST",
        url: buildUrl(baseUrl, call),
        headers: call.body ? { "Content-Type": "application/json", ...call.headers } : call.headers,
        ...(call.body && { body: JSON.stringify(call.body) }),
        ...(call.signal && { signal: call.signal }),
      });
    } catch (error) {
      if (call.signal?.aborted) throw error;
      throw new ApiTransportError("network", { cause: error });
    }
    const requestId = response.headers["x-request-id"] ?? call.headers["X-Request-Id"];
    return {
      status: response.status,
      headers: response.headers,
      body: parseJson(response.body),
      ...(requestId !== undefined && { requestId }),
    };
  };

  const run = interceptors.reduceRight<(call: ApiCall) => Promise<ApiResponse>>(
    (next, interceptor) => (call) => interceptor(call, next),
    transport,
  );

  return {
    send(endpointId, { pathParams, query = {}, body, signal }) {
      return run({
        endpointId,
        endpoint: ENDPOINTS[endpointId],
        pathParams,
        query,
        headers: {},
        ...(body && { body }),
        ...(signal && { signal }),
      });
    },
  };
}

function buildUrl(baseUrl: string, { endpoint, pathParams, query }: ApiCall): string {
  const path = endpoint.path.replace(/\{(\w+)\}/g, (...[, name]: string[]) => {
    const value = name === undefined ? undefined : pathParams[name];
    if (value === undefined) throw new Error(`Missing path parameter ${name}`);
    return encodeURIComponent(value);
  });
  const search = Object.entries(query)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
  return `${baseUrl.replace(/\/+$/, "")}${path}${search ? `?${search}` : ""}`;
}

function parseJson(text: string): unknown {
  if (text === "") return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}
