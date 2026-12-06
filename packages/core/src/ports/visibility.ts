/** Whether the page (web) or app (React Native) is in the foreground. */
export interface VisibilityPort {
  isVisible(): boolean;
  /** Calls `listener` on every change. Returns a function that removes the listener. */
  subscribe(listener: (isVisible: boolean) => void): () => void;
}
