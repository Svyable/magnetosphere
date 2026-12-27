import { describe, expect, it } from "vitest";
import { isHfFrequency, parseFrequencyMHz, RECEIVER_BANDS, withinReportedTuningRange } from "./rf-receiver";

describe("reported RF receiver capabilities", () => {
  it("rejects blank, invalid, nonpositive and nonfinite input", () => {
    for (const input of ["", " ", "-1", "0", "NaN", "Infinity", "0x20", "1e999", "10 MHz"]) {
      expect(parseFrequencyMHz(input)).toBeNull();
    }
    expect(parseFrequencyMHz("1575.42")).toBe(1575.42);
    expect(parseFrequencyMHz("2.4e3")).toBe(2400);
  });
  it("distinguishes tuning limits from NOAA HF and GPS L1", () => {
    for (const band of RECEIVER_BANDS) {
      expect(withinReportedTuningRange(10, band)).toBe(false);
      expect(withinReportedTuningRange(1575.42, band)).toBe(false);
      expect(withinReportedTuningRange(2400, band)).toBe(true);
      expect(withinReportedTuningRange(band.minMHz, band)).toBe(true);
      expect(withinReportedTuningRange(band.maxMHz, band)).toBe(true);
      expect(withinReportedTuningRange(band.minMHz - .001, band)).toBe(false);
      expect(withinReportedTuningRange(band.maxMHz + .001, band)).toBe(false);
      expect(withinReportedTuningRange(Infinity, band)).toBe(false);
    }
    expect(isHfFrequency(3)).toBe(true);
    expect(isHfFrequency(30)).toBe(true);
    expect(isHfFrequency(30.001)).toBe(false);
    expect(isHfFrequency(1575.42)).toBe(false);
  });
});
