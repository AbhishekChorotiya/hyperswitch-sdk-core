/** A request core asks the platform to send. Plain data, so every platform can implement it. */
export interface HttpRequest {
  readonly method: "GET" | "POST";
  /** Absolute URL, query string included. */
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  /** Serialized body (JSON) for POST. */
  readonly body?: string;
  readonly signal?: AbortSignal;
}

export interface HttpResponse {
  readonly status: number;
  /** Header names in lower case. */
  readonly headers: Readonly<Record<string, string>>;
  /** Raw body text; core parses it. */
  readonly body: string;
}

/**
 * Network access for core: `fetch` on web, native HTTP on React Native (doc 17 §2).
 * Resolves for every HTTP status. Rejects only when no response arrived (offline, CORS, DNS)
 * or with `signal.reason` when the signal aborts.
 */
export interface HttpPort {
  send(request: HttpRequest): Promise<HttpResponse>;
}
