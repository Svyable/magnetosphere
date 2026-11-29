/**
 * The real sky behind the magnetosphere.
 *
 * Stars: HYG Database v4.1 (CC BY-SA 4.0) — every catalogued star with V ≤ 7.0 (~15,600), at
 * J2000 RA/Dec, drawn with its catalogue brightness and B–V colour. Milky Way: a glow texture
 * built from the summed light of HYG stars with 7 < V ≤ 9.5, so its shape comes from star
 * counts, not a painting. Sun, Moon and planets: astronomy-engine (MIT), geocentric J2000.
 *
 * Placement: the scene puts the Sun on +X. Each celestial object is placed by its RA offset
 * from the Sun (ra − raSun) and its declination, in the same tilted frame the scene uses for
 * Earth, so the Sun sits in front of its true constellation and lines up with the lighting.
 * The scene's own Sun direction is approximate (±1–4°, no equation of time), so the whole sky
 * inherits that small offset; relative star positions are exact to catalogue precision.
 */
import * as A from "astronomy-engine";

export const STAR_CATALOG_PATH = "data/sky/stars-v7.json";
export const MILKY_WAY_PATH = "data/sky/milkyway-hyg-1024.png";
export const SKY_SOURCES = {
  hyg: "https://github.com/astronexus/HYG-Database",
  hygLicense: "https://creativecommons.org/licenses/by-sa/4.0/",
  astronomyEngine: "https://github.com/cosinekitty/astronomy",
} as const;

const KM_PER_AU = 149_597_870.7;
export const EARTH_RADIUS_KM = 6371;

export interface StarCatalog { count: number; ra: Float32Array; dec: Float32Array; mag: Float32Array; ci: Float32Array; names: Map<number, string> }

/** Validate the bundled catalogue: equal-length arrays, physical ranges, no silent truncation. */
export function parseStarCatalog(raw: unknown): StarCatalog {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  const arr = (k: string) => (o && Array.isArray(o[k]) ? (o[k] as unknown[]) : null);
  const ra = arr("ra"), dec = arr("dec"), mag = arr("mag"), ci = arr("ci");
  if (!ra || !dec || !mag || !ci || !(ra.length === dec.length && dec.length === mag.length && mag.length === ci.length) || ra.length < 1000)
    throw new Error("Star catalogue has an unexpected shape");
  const n = ra.length;
  const out: StarCatalog = { count: n, ra: new Float32Array(n), dec: new Float32Array(n), mag: new Float32Array(n), ci: new Float32Array(n), names: new Map() };
  for (let i = 0; i < n; i++) {
    const r = ra[i], d = dec[i], m = mag[i], c = ci[i];
    if (typeof r !== "number" || typeof d !== "number" || typeof m !== "number" || r < 0 || r >= 360 || d < -90 || d > 90 || m < -2 || m > 7.5)
      throw new Error(`Star catalogue row ${i} is out of range`);
    out.ra[i] = r; out.dec[i] = d; out.mag[i] = m;
    out.ci[i] = typeof c === "number" && c > -0.5 && c < 2.5 ? c : 0.65; // unknown colour → solar-like
  }
  for (const e of arr("names") ?? []) {
    if (Array.isArray(e) && typeof e[0] === "number" && typeof e[1] === "string" && e[0] >= 0 && e[0] < n) out.names.set(e[0], e[1]);
  }
  return out;
}

/** RA offset from the Sun, wrapped to (−180, 180]; this is the scene "longitude" of a sky object. */
export function relLon(raDeg: number, raSunDeg: number): number {
  const d = (((raDeg - raSunDeg) % 360) + 540) % 360 - 180;
  return d === -180 ? 180 : d;
}

/** B–V colour index → effective temperature (Ballesteros 2012). */
export function bvToKelvin(bv: number): number {
  const b = Math.min(2.0, Math.max(-0.4, bv));
  return 4600 * (1 / (0.92 * b + 1.7) + 1 / (0.92 * b + 0.62));
}
/** Temperature → display RGB (0–1), a standard blackbody fit, gently desaturated for the dark sky. */
export function kelvinToRgb(k: number): [number, number, number] {
  const t = Math.min(40000, Math.max(1000, k)) / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const c = (v: number) => Math.min(1, Math.max(0, v / 255));
  const rgb: [number, number, number] = [c(r), c(g), c(b)];
  const mean = (rgb[0] + rgb[1] + rgb[2]) / 3;
  return rgb.map(v => mean + (v - mean) * 0.75) as [number, number, number];
}

/** Point size (px) and opacity from apparent magnitude: brighter stars are bigger and opaque. */
export function starSprite(mag: number, dpr = 1): { size: number; alpha: number } {
  const flux = Math.pow(10, -0.4 * (mag - 6.5)); // relative to the naked-eye limit
  return { size: Math.min(9, 1.8 + 1.4 * Math.pow(flux, 0.33)) * dpr, alpha: Math.min(1, 0.3 + 0.38 * Math.pow(flux, 0.5)) };
}

export interface SkyBody { name: string; ra: number; dec: number; distKm: number; mag: number | null; phase?: number }
const eq = (v: A.Vector) => { const e = A.EquatorFromVector(v); return { ra: e.ra * 15, dec: e.dec, distKm: e.dist * KM_PER_AU }; };

export const SKY_PLANETS = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn"] as const;
/** Geocentric J2000 positions of the Sun, Moon and naked-eye planets at time t. */
export function skyBodies(t: number): { sun: SkyBody; moon: SkyBody; planets: SkyBody[] } {
  const d = new Date(t);
  const sun = { name: "Sun", ...eq(A.GeoVector(A.Body.Sun, d, true)), mag: -26.7 };
  const ill = A.Illumination(A.Body.Moon, d);
  const moon = { name: "Moon", ...eq(A.GeoMoon(d)), mag: ill.mag, phase: ill.phase_fraction };
  const planets = SKY_PLANETS.map(name => {
    const body = A.Body[name];
    return { name, ...eq(A.GeoVector(body, d, true)), mag: A.Illumination(body, d).mag };
  });
  return { sun, moon, planets };
}

/** Great-circle separation between two RA/Dec positions, degrees. */
export function separationDeg(a: { ra: number; dec: number }, b: { ra: number; dec: number }): number {
  const r = Math.PI / 180;
  const c = Math.sin(a.dec * r) * Math.sin(b.dec * r) + Math.cos(a.dec * r) * Math.cos(b.dec * r) * Math.cos((a.ra - b.ra) * r);
  return Math.acos(Math.min(1, Math.max(-1, c))) / r;
}
