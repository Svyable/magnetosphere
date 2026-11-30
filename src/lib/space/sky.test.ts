import { describe, expect, it } from "vitest";
import { bvToKelvin, kelvinToRgb, parseStarCatalog, relLon, separationDeg, skyBodies, starSprite } from "./sky";
// The 1200 brightest rows of the bundled HYG v4.1 (CC BY-SA 4.0) catalogue, unmodified.
import fixture from "./fixtures/stars-v7-top1200.json";

describe("HYG star catalogue", () => {
  const c = parseStarCatalog(fixture);
  const byName = (n: string) => [...c.names.entries()].find(([, v]) => v === n)![0];
  it("loads real stars at their J2000 positions, brightest first", () => {
    expect(c.count).toBe(1200);
    const sirius = byName("Sirius");
    expect(sirius).toBe(0);
    expect(c.ra[sirius]).toBeCloseTo(101.287, 3); // 6h 45m 09s
    expect(c.dec[sirius]).toBeCloseTo(-16.716, 3);
    expect(c.mag[sirius]).toBeCloseTo(-1.44, 2);
    expect(c.dec[byName("Polaris")]).toBeCloseTo(89.264, 3);
    expect(c.ra[byName("Vega")]).toBeCloseTo(279.235, 3);
    for (let i = 1; i < c.count; i++) expect(c.mag[i]).toBeGreaterThanOrEqual(c.mag[i - 1]!);
  });
  it("rejects mismatched or out-of-range catalogues", () => {
    expect(() => parseStarCatalog({ ra: [1], dec: [1], mag: [1], ci: [0] })).toThrow();
    const bad = { ...fixture, dec: [95, ...(fixture as { dec: number[] }).dec.slice(1)] };
    expect(() => parseStarCatalog(bad)).toThrow(/row 0/);
  });
});

describe("star appearance from catalogue values", () => {
  it("B–V maps to plausible temperatures and colours", () => {
    expect(bvToKelvin(0.009)).toBeGreaterThan(9000);            // Sirius, A1V ~9,900 K
    expect(bvToKelvin(0.656)).toBeGreaterThan(5500);            // the Sun ~5,800 K
    expect(bvToKelvin(0.656)).toBeLessThan(6100);
    expect(bvToKelvin(1.5)).toBeLessThan(4000);                 // Betelgeuse, M1-2 ~3,600 K
    const [r, , b] = kelvinToRgb(bvToKelvin(1.5));
    expect(r).toBeGreaterThan(b);
    const [r2, , b2] = kelvinToRgb(bvToKelvin(-0.03));          // Rigel, blue-white
    expect(b2).toBeGreaterThan(r2 - 0.05);
  });
  it("brighter stars are larger and more opaque, within caps", () => {
    const s = starSprite(-1.44), m = starSprite(3), f = starSprite(7);
    expect(s.size).toBeGreaterThan(m.size);
    expect(m.size).toBeGreaterThan(f.size);
    expect(s.size).toBeLessThanOrEqual(9);
    expect(s.alpha).toBe(1);
    expect(f.alpha).toBeGreaterThan(0.1);
  });
});

describe("Sun, Moon and planets (astronomy-engine)", () => {
  it("puts the Moon over the Sun at the 8 April 2024 total eclipse", () => {
    const b = skyBodies(Date.UTC(2024, 3, 8, 18, 17));
    expect(separationDeg(b.sun, b.moon)).toBeLessThan(0.6); // geocentric, includes lunar parallax
    expect(b.moon.distKm).toBeGreaterThan(355_000);
    expect(b.moon.distKm).toBeLessThan(365_000);            // perigee-ish: ~359,800 km
    expect(b.moon.phase!).toBeLessThan(0.01);               // new moon
  });
  it("puts the Sun at RA ≈ 0°, Dec ≈ 0° at the March 2026 equinox", () => {
    const { sun } = skyBodies(Date.UTC(2026, 2, 20, 14, 46));
    // J2000 frame: 26.2 years of precession (~50.3"/yr along the ecliptic) shifts the equinox point
    // by ~0.34° in RA and ~0.15° in Dec from the of-date (0°, 0°) position.
    expect(360 - sun.ra).toBeCloseTo(0.337, 1);
    expect(sun.dec).toBeCloseTo(-0.146, 1);
    expect(sun.distKm / 149_597_870.7).toBeCloseTo(0.996, 2);
  });
  it("returns the five naked-eye planets with plausible magnitudes", () => {
    const { planets } = skyBodies(Date.UTC(2026, 10, 29, 12));
    expect(planets.map(p => p.name)).toEqual(["Mercury", "Venus", "Mars", "Jupiter", "Saturn"]);
    const venus = planets[1]!;
    expect(venus.mag!).toBeLessThan(-3.5);
    expect(venus.mag!).toBeGreaterThan(-5);
    for (const p of planets) { expect(p.ra).toBeGreaterThanOrEqual(0); expect(p.ra).toBeLessThan(360); }
  });
  it("relLon wraps the RA offset from the Sun into (−180, 180]", () => {
    expect(relLon(10, 350)).toBe(20);
    expect(relLon(350, 10)).toBe(-20);
    expect(relLon(190, 10)).toBe(180);
    expect(relLon(10, 10)).toBe(0);
  });
});
