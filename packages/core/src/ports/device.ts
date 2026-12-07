export interface DevicePort {
  /** Coarse browser name for `x-browser-name` (`Safari`, `Chrome`, …); `undefined` on native. */
  browserName(): string | undefined;
}
