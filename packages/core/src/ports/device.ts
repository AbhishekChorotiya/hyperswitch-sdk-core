export interface DevicePort {
  /** Coarse browser name for `x-browser-name` (`Safari`, `Chrome`, …); `undefined` on native. */
  browserName(): string | undefined;
  /** Device data for confirm's `browser_info`, which 3DS needs (doc 10 §4.2). */
  browserInfo(): BrowserInfo;
}

export interface BrowserInfo {
  readonly userAgent: string;
  readonly language: string;
  readonly colorDepth: number;
  readonly screenHeight: number;
  readonly screenWidth: number;
  /** `new Date().getTimezoneOffset()` as is (minutes behind UTC): EMV 3DS `browserTZ`. */
  readonly timeZone: number;
}
