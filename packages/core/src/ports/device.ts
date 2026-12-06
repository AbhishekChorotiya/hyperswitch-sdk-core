/**
 * Device facts for `browser_info` on confirm (doc 10 §4.2) and for request headers.
 * Web reads them in the controller frame; React Native from the OS.
 */
export interface DeviceInfo {
  readonly userAgent: string;
  readonly language: string;
  readonly colorDepth: number;
  readonly screenHeight: number;
  readonly screenWidth: number;
  /** Minutes east of UTC (`-new Date().getTimezoneOffset()` on web). */
  readonly timeZoneOffsetMinutes: number;
  readonly osType?: string;
  readonly osVersion?: string;
  readonly deviceModel?: string;
}

export interface DevicePort {
  /** Read once per confirm, so values are current. */
  info(): DeviceInfo;
  /** Coarse browser name for `x-browser-name` (`Safari`, `Chrome`, …); `undefined` on native. */
  browserName(): string | undefined;
}
