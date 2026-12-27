/** Reported bare-board tuning ranges, NOT reception sensitivity or space-weather measurements.
 * Source: Keven Crick, ESP32 Space Observatory README at 58b5a36f. */
export const RECEIVER_SOURCE = "https://github.com/Keven-Crick/esp32-space-observatory/blob/58b5a36f560e65d422c4c4c83788bf1dd6cf8c73/README.md";
export const RECEIVER_VIEW = "https://listentospace.com/#stations";
export const RECEIVER_BANDS = [
  { name: "ESP32-C6", minMHz: 1777, maxMHz: 2929 },
  { name: "ESP32-S3", minMHz: 1831, maxMHz: 2799 },
] as const;

export function parseFrequencyMHz(input: string): number | null {
  const value = input.trim();
  if (!value || !/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)) return null;
  const mhz = Number(value);
  return Number.isFinite(mhz) && mhz > 0 ? mhz : null;
}

export function withinReportedTuningRange(
  mhz: number,
  range: { minMHz: number; maxMHz: number },
): boolean {
  return Number.isFinite(mhz) && mhz > 0 && mhz >= range.minMHz && mhz <= range.maxMHz;
}

/** NOAA D-RAP addresses HF propagation (3–30 MHz), not individual links. */
export function isHfFrequency(mhz: number): boolean {
  return Number.isFinite(mhz) && mhz >= 3 && mhz <= 30;
}
