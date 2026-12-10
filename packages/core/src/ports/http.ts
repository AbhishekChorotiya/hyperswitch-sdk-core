// HttpPort: the network interface the platform implements for core.
export interface HttpRequest {
  readonly method: "GET" | "POST";
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: string;
  readonly signal?: AbortSignal;
}

export interface HttpResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

// Resolves for every HTTP status; rejects only when no response arrived or the signal aborted.
export interface HttpPort {
  send(request: HttpRequest): Promise<HttpResponse>;
}
