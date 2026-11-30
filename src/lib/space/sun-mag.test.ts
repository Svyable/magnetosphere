import { describe, expect, it } from "vitest";
import {
  advanceLon, carringtonL0, currentRegions, daysToWestLimb, diskXY, earthFootpointW, hale, hmiDiskFraction, parseRegions,
  parseSolarProbabilities, regionLonAt, solarB0, sunDistanceAU,
} from "./sun-mag";
// Real NOAA SWPC products captured 2026-11-29 ~13:40 UTC, unmodified.
import regionsFixture from "./fixtures/solar-regions-2026-11-29.json";
import probsFixture from "./fixtures/solar-probabilities-2026-11-29.json";

const day = (d: number, h = 0) => Date.UTC(2026, 10, d, h);

describe("NOAA active regions (real data)", () => {
  const rows = parseRegions(regionsFixture);
  const now = currentRegions(rows);
  it("keeps NOAA's newest daily list with each region's 31-day history", () => {
    expect(rows).toHaveLength(210);
    expect(now.date).toBe(day(29));
    expect(now.regions.map(r => r.region).sort()).toEqual([4582, 4583, 4584, 4585]);
    const r4583 = now.regions.find(r => r.region === 4583)!;
    expect(r4583.location).toBe("N05E03");
    expect(r4583.lonE).toBe(3); // NOAA: east positive
    expect(r4583.history.map(h => h.lonE).slice(-3)).toEqual([33, 19, 3]);
    expect(now.regions[0]!.magClass).toBe("B"); // ranked by magnetic complexity, then area
  });
  it("rejects unusable payloads", () => {
    expect(() => parseRegions({})).toThrow();
    expect(() => parseRegions([{ region: "x" }])).toThrow();
  });
});

describe("Hale (Mount Wilson) magnetic classes", () => {
  it("names and ranks NOAA codes, delta being most flare-productive", () => {
    expect(hale("A")).toMatchObject({ name: "α alpha", rank: 1 });
    expect(hale("B")).toMatchObject({ name: "β beta", rank: 2 });
    expect(hale("BG")).toMatchObject({ name: "βγ beta-gamma", rank: 3 });
    expect(hale("BGD")).toMatchObject({ name: "βγδ beta-gamma-delta", rank: 5 });
    expect(hale("BD").rank).toBe(4);
    expect(hale(null).rank).toBe(0);
  });
});

describe("solar disk geometry", () => {
  it("B0 matches Meeus's worked example (1992 Oct 13.0 TD: +6.03°) and the annual cycle", () => {
    expect(solarB0(Date.UTC(1992, 9, 12, 23, 59))).toBeCloseTo(6.03, 1);
    expect(solarB0(Date.UTC(2026, 2, 6))).toBeLessThan(-7.1);   // southern pole most visible ~Mar 6
    expect(solarB0(Date.UTC(2026, 8, 8))).toBeGreaterThan(7.1); // northern ~Sep 8
    expect(Math.abs(solarB0(Date.UTC(2026, 11, 7)))).toBeLessThan(0.3);
  });
  it("projects heliographic points onto the disk (west = right, north = up)", () => {
    const c = diskXY(0, 0, 0);
    expect(c.x).toBeCloseTo(0, 9); expect(c.y).toBeCloseTo(0, 9); expect(c.visible).toBe(true);
    const w = diskXY(0, -60, 0); // 60° west
    expect(w.x).toBeCloseTo(Math.sin(Math.PI / 3), 6);
    expect(diskXY(0, 60, 0).x).toBeLessThan(0);
    expect(diskXY(30, 0, 0).y).toBeCloseTo(0.5, 6);
    expect(diskXY(0, -95, 0).visible).toBe(false);
    expect(diskXY(88, 0, 7).visible).toBe(true);   // north pole tipped towards us
    expect(diskXY(-88, 0, 7).visible).toBe(false);
  });
  it("predicts the HMI browse-image disk radius measured on today's image (482.5 px of 512)", () => {
    expect(hmiDiskFraction(day(29, 13)) * 512).toBeCloseTo(482.5, 0);
    expect(sunDistanceAU(day(29, 13))).toBeCloseTo(0.986, 2);
  });
  it("advances longitudes by apparent solar rotation (~13.2°/day westward)", () => {
    expect(advanceLon(3, day(29), day(30))).toBeCloseTo(3 - 13.2, 0);
    expect(daysToWestLimb(-36)).toBeCloseTo(54 / 13.2, 1);
    expect(daysToWestLimb(-95)).toBe(0);
  });
});

describe("Earth's Parker-spiral footpoint", () => {
  it("is ~61° W at 400 km/s and closer to central meridian for faster wind", () => {
    expect(earthFootpointW(400)!).toBeCloseTo(61.4, 0);
    expect(earthFootpointW(700)!).toBeCloseTo(35.1, 0);
    expect(earthFootpointW(50)).toBeNull();
  });
});

describe("NOAA whole-disk probabilities (real data)", () => {
  it("returns the latest issue's three days", () => {
    const p = parseSolarProbabilities(probsFixture)!;
    expect(p).toHaveLength(3);
    expect(p[0]!.date).toBe(day(29));
    for (const d of p) for (const v of [d.c, d.m, d.x, d.proton]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
    expect(parseSolarProbabilities([])).toBeNull();
  });
});

describe("Carrington placement", () => {
  it("matches Meeus example 29.a for L0", () => {
    // 1992 Oct 13.0 TD (≈ UT within ~1 min) → L0 = 238.63°
    expect(carringtonL0(Date.UTC(1992, 9, 13))).toBeCloseTo(238.63, 0);
  });
  it("puts NOAA regions where SDO/HMI saw strong field on 2026-11-29 13:30 UTC", () => {
    const { regions } = currentRegions(parseRegions(regionsFixture));
    const at = Date.UTC(2026, 10, 29, 13, 30);
    const lon = (n: number) => regionLonAt(regions.find(r => r.region === n)!, at);
    // Strong-field patches measured on latest_1024_HMIB 20261129_133000 (east positive):
    // S10 E50, N10 W30, N04 E10, N14 W14. Allow 4° for NOAA rounding and patch centroids.
    expect(Math.abs(lon(4584) - 50)).toBeLessThan(4);
    expect(Math.abs(lon(4585) + 30)).toBeLessThan(4);
    expect(Math.abs(lon(4583) - 10)).toBeLessThan(4);
    expect(Math.abs(lon(4582) + 14)).toBeLessThan(4);
  });
  it("falls back to rotating NOAA's location when no Carrington longitude is given", () => {
    const t0 = Date.UTC(2026, 10, 29);
    expect(regionLonAt({ carrL: null, lonE: 10, date: t0 }, t0 + 86_400_000)).toBeCloseTo(10 - 360 / 27.2753, 6);
  });
});
