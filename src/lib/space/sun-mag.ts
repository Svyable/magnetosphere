/**
 * The Sun's magnetic field, now: NOAA SWPC active regions (with Mount Wilson / Hale magnetic
 * classes and NOAA per-region flare probabilities) placed on NASA SDO/HMI's latest magnetogram,
 * plus Earth's nominal magnetic footpoint on the Sun from the measured L1 solar-wind speed.
 *
 * Integrity:
 * - Region positions come from NOAA's daily list. Each region's NOAA Carrington longitude is
 *   placed on the disk with the central-meridian Carrington longitude L0 at the time shown
 *   (Meeus ch. 29), so the overlay follows solar rotation without assuming when NOAA's
 *   "observed_date" is valid. (Checked against HMI 2026-11-29 13:30 UTC: all four listed regions
 *   fall within ~3° of the strong-field patches on the disk; the date-based guess was ~14° off.)
 *   Rows without a Carrington longitude fall back to rotating NOAA's location from 00:00 UTC.
 * - The footpoint is the classic Parker-spiral estimate (Ω·r/v); real connectivity is often
 *   tens of degrees off. It is a model guide to which regions are best placed for energetic
 *   particles to reach Earth, not a forecast.
 */
import * as A from "astronomy-engine";

export const SUN_URLS = {
  regions: "https://services.swpc.noaa.gov/json/solar_regions.json",
  probabilities: "https://services.swpc.noaa.gov/json/solar_probabilities.json",
  magnetogram: "https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_HMIB.jpg",
  magnetogramColor: "https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_HMIBC.jpg",
  sdo: "https://sdo.gsfc.nasa.gov/data/",
  regionsInfo: "https://www.swpc.noaa.gov/products/solar-region-summary",
} as const;

const D2R = Math.PI / 180;
/** Carrington sidereal rotation (25.38 d): degrees per day and rad/s. */
export const SUN_ROT_DEG_PER_DAY = 360 / 25.38;
const OMEGA_SID = (2 * Math.PI) / (25.38 * 86_400);
const KM_PER_AU = 149_597_870.7;
/** Apparent rotation seen from Earth (synodic, ~27.28 d). */
export const SYNODIC_DEG_PER_DAY = 360 / 27.2753;

export interface RegionDay {
  date: number; region: number; lat: number; lonE: number; location: string;
  magClass: string | null; spotClass: string | null; area: number | null; spots: number | null;
  probC: number | null; probM: number | null; probX: number | null; probProton: number | null;
  events: { c: number; m: number; x: number };
  /** NOAA Carrington longitude (deg), the rotation-independent position. */
  carrL: number | null;
}

const num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export function parseRegions(raw: unknown): RegionDay[] {
  if (!Array.isArray(raw)) throw new Error("NOAA solar region list is not a JSON array");
  const out: RegionDay[] = [];
  for (const r of raw) {
    const o = r && typeof r === "object" ? (r as Record<string, unknown>) : null;
    if (!o) continue;
    const d = typeof o["observed_date"] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o["observed_date"]) ? Date.parse(o["observed_date"] + "T00:00:00Z") : NaN;
    const region = num(o["region"], 1, 99_999), lat = num(o["latitude"], -90, 90), lonE = num(o["longitude"], -180, 180);
    if (!Number.isFinite(d) || region === null || lat === null || lonE === null) continue;
    out.push({
      date: d, region, lat, lonE, location: str(o["location"]) ?? "",
      magClass: str(o["mag_class"]), spotClass: str(o["spot_class"]),
      area: num(o["area"], 0, 10_000), spots: num(o["number_spots"], 0, 500),
      probC: num(o["c_flare_probability"], 0, 100), probM: num(o["m_flare_probability"], 0, 100),
      probX: num(o["x_flare_probability"], 0, 100), probProton: num(o["proton_probability"], 0, 100),
      carrL: num(o["carrington_longitude"], 0, 360),
      events: { c: num(o["c_xray_events"], 0, 999) ?? 0, m: num(o["m_xray_events"], 0, 999) ?? 0, x: num(o["x_xray_events"], 0, 999) ?? 0 },
    });
  }
  if (raw.length && !out.length) throw new Error("NOAA solar region list has no valid rows");
  return out.sort((a, b) => a.date - b.date || a.region - b.region);
}

/** NOAA's most recent daily list, plus each region's history in the file (oldest first). */
export function currentRegions(rows: RegionDay[]): { date: number | null; regions: (RegionDay & { history: RegionDay[] })[] } {
  if (!rows.length) return { date: null, regions: [] };
  const date = rows[rows.length - 1]!.date;
  return {
    date,
    regions: rows.filter(r => r.date === date).map(r => ({ ...r, history: rows.filter(h => h.region === r.region) }))
      .sort((a, b) => hale(b.magClass).rank - hale(a.magClass).rank || (b.area ?? 0) - (a.area ?? 0)),
  };
}

/** Mount Wilson (Hale) magnetic classes as NOAA codes them (A, B, G, BG, BD, BGD, ...). */
export function hale(code: string | null): { name: string; rank: number; plain: string } {
  const c = (code ?? "").toUpperCase().replace(/[^ABGD]/g, "");
  if (!c) return { name: "unclassified", rank: 0, plain: "No magnetic classification reported" };
  const delta = c.includes("D"), gamma = c.includes("G"), beta = c.includes("B"), alpha = c === "A";
  const name = alpha ? "α alpha" : [beta && "β", gamma && "γ", delta && "δ"].filter(Boolean).join("") + " " +
    [beta && "beta", gamma && "gamma", delta && "delta"].filter(Boolean).join("-");
  const rank = alpha ? 1 : delta ? (gamma ? 5 : 4) : gamma ? 3 : 2;
  const plain = alpha ? "Single polarity — magnetically simple"
    : delta ? "Opposite polarities packed inside one penumbra — the most flare-productive configuration"
    : gamma ? "Mixed polarities with no clear dividing line — complex"
    : "A simple pair of opposite polarities";
  return { name: name.trim(), rank, plain };
}

/** Heliographic latitude of the disk centre, B0 (Meeus, Astronomical Algorithms ch. 29), degrees. */
export function solarB0(t: number): number {
  const d = new Date(t);
  const jd = t / 86_400_000 + 2440587.5;
  const lambda = A.SunPosition(d).elon; // apparent ecliptic longitude of date
  const K = 73.6667 + (1.3958333 * (jd - 2396758)) / 36525;
  return Math.asin(Math.sin((lambda - K) * D2R) * Math.sin(7.25 * D2R)) / D2R;
}

/**
 * Carrington longitude of the central meridian, L0 (Meeus, Astronomical Algorithms ch. 29),
 * degrees in [0, 360). Meeus example 29.a: 1992 Oct 13.0 → 238.63°.
 */
export function carringtonL0(t: number): number {
  const jd = t / 86_400_000 + 2440587.5;
  const lambda = A.SunPosition(new Date(t)).elon;
  const K = 73.6667 + (1.3958333 * (jd - 2396758)) / 36525;
  const theta = ((jd - 2398220) * 360) / 25.38;
  const eta = Math.atan2(-Math.sin((lambda - K) * D2R) * Math.cos(7.25 * D2R), -Math.cos((lambda - K) * D2R)) / D2R;
  return (((eta - theta) % 360) + 360) % 360;
}

const wrap180 = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

/** A region's east-positive longitude from central meridian at time t. */
export function regionLonAt(r: Pick<RegionDay, "carrL" | "lonE" | "date">, t: number): number {
  return r.carrL !== null ? wrap180(carringtonL0(t) - r.carrL) : advanceLon(r.lonE, r.date, t);
}

/** Earth–Sun distance (AU). */
export const sunDistanceAU = (t: number) => A.GeoVector(A.Body.Sun, new Date(t), false).Length();

/**
 * Orthographic disk position of a heliographic point, as fractions of the solar radius:
 * x to the west (right, solar north up), y to the north. `visible` is false behind the limb.
 */
export function diskXY(lat: number, lonE: number, b0: number): { x: number; y: number; visible: boolean } {
  const la = lat * D2R, lo = lonE * D2R, b = b0 * D2R;
  return {
    x: -Math.cos(la) * Math.sin(lo),
    y: Math.sin(la) * Math.cos(b) - Math.cos(la) * Math.cos(lo) * Math.sin(b),
    visible: Math.sin(la) * Math.sin(b) + Math.cos(la) * Math.cos(lo) * Math.cos(b) > 0,
  };
}

/** Solar disk radius as a fraction of half the SDO 1024² browse image (HMI 2.0164″/px). */
export const hmiDiskFraction = (t: number) => 959.63 / sunDistanceAU(t) / 2.0164 / 512;

/** Region longitude advanced by apparent (synodic) rotation from NOAA's date to time t. */
export const advanceLon = (lonE: number, from: number, to: number) => lonE - ((to - from) / 86_400_000) * SYNODIC_DEG_PER_DAY;

/**
 * Parker-spiral footpoint of Earth's field line: degrees WEST of central meridian
 * (Ω_sidereal × 1 AU / v). ~61° W at 400 km/s, ~35° W at 700 km/s.
 */
export function earthFootpointW(speedKmS: number): number | null {
  if (!Number.isFinite(speedKmS) || speedKmS < 200 || speedKmS > 3000) return null;
  return (OMEGA_SID * KM_PER_AU) / speedKmS / D2R;
}

/** Days until a region at east-positive longitude reaches the west limb (−90°). */
export const daysToWestLimb = (lonE: number) => Math.max(0, (lonE + 90) / SYNODIC_DEG_PER_DAY);

export interface DayProbs { date: number; c: number; m: number; x: number; proton: number }
/** NOAA whole-disk flare and ≥10 MeV proton probabilities for the next three days (latest issue). */
export function parseSolarProbabilities(raw: unknown): DayProbs[] | null {
  if (!Array.isArray(raw) || !raw.length) return null;
  const rows = raw.filter(r => r && typeof r === "object" && typeof (r as Record<string, unknown>)["date"] === "string")
    .sort((a, b) => String((a as Record<string, unknown>)["date"]).localeCompare(String((b as Record<string, unknown>)["date"])));
  const o = rows.at(-1) as Record<string, unknown> | undefined;
  if (!o) return null;
  const base = Date.parse(String(o["date"]).slice(0, 10) + "T00:00:00Z");
  if (!Number.isFinite(base)) return null;
  const out: DayProbs[] = [];
  for (const k of [1, 2, 3]) {
    const c = num(o[`c_class_${k}_day`], 0, 100), m = num(o[`m_class_${k}_day`], 0, 100), x = num(o[`x_class_${k}_day`], 0, 100), p = num(o[`10mev_protons_${k}_day`], 0, 100);
    if (c === null || m === null || x === null || p === null) return null;
    out.push({ date: base + (k - 1) * 86_400_000, c, m, x, proton: p });
  }
  return out;
}
