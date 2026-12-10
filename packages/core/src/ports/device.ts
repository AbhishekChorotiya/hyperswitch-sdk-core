// DevicePort: browser and device info core needs but cannot read itself.
export interface DevicePort {
  browserName(): string | undefined;
  browserInfo(): BrowserInfo;
}

export interface BrowserInfo {
  readonly userAgent: string;
  readonly language: string;
  readonly colorDepth: number;
  readonly screenHeight: number;
  readonly screenWidth: number;
  // Raw `Date().getTimezoneOffset()` (minutes behind UTC) — do not flip the sign.
  readonly timeZone: number;
}
