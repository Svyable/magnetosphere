import { describe, expect, it } from "vitest";
import { feedDisplay, layerDisplay, overlayCurrent } from "./observatory-ui";

describe("observatory GUI truthfulness", () => {
  it("distinguishes a failed refresh from expiration of the last observation", () => {
    expect(feedDisplay("live", true)).toBe("current · refresh failed");
    expect(feedDisplay("stale", true)).toBe("stale · refresh failed");
    expect(feedDisplay("disconnected", true)).toBe("unavailable");
    expect(feedDisplay("loading", false)).toBe("loading");
    expect(feedDisplay("loading", true)).toBe("unavailable");
  });
  it("rejects missing, nonfinite, stale and future overlay timestamps", () => {
    const now = 1_000_000, limit = 120_000;
    expect(overlayCurrent(now - limit, now, limit)).toBe(true);
    expect(overlayCurrent(now - limit - 1, now, limit)).toBe(false);
    expect(overlayCurrent(now + 60_001, now, limit)).toBe(false);
    expect(overlayCurrent(null, now, limit)).toBe(false);
    expect(overlayCurrent(NaN, now, limit)).toBe(false);
  });
  it("preserves user selection while explaining temporary suppression and scenario overrides", () => {
    expect(layerDisplay(true, false, "historical clock", "forecast")).toBe("hidden · historical clock");
    expect(layerDisplay(false, false, "historical clock", "forecast")).toBe("forecast");
    expect(layerDisplay(false, true, null, "empirical")).toBe("scenario model · forced on");
  });
});
