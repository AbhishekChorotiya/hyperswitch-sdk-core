// Core compiles without DOM or Node types (doc 17 §3). These web-platform globals exist on every
// target (browsers, Node ≥ 22, React Native), so only the members core uses are declared here.

interface AbortSignal {
  readonly aborted: boolean;
  readonly reason: unknown;
  addEventListener(type: "abort", listener: () => void, options?: { once?: boolean }): void;
  removeEventListener(type: "abort", listener: () => void): void;
}

interface AbortController {
  readonly signal: AbortSignal;
  abort(reason?: unknown): void;
}

declare const AbortController: new () => AbortController;
