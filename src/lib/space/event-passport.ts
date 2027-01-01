import { z } from "zod";
import { propagationSeconds } from "./model";

const time = z.number().int().positive().max(8.64e15 - 1e8);
const count = z.number().int().nonnegative().safe();
const track = z.object({
  latestCaptureAt: time, updatedAt: time,
  pairedPeriods: count.positive(), maeKp: z.number().min(0).max(9),
  observedStormPeriods: count, missedStorms: count, falseAlarms: count,
}).refine(r => r.latestCaptureAt <= r.updatedAt && r.missedStorms <= r.observedStormPeriods &&
  r.observedStormPeriods + r.falseAlarms <= r.pairedPeriods);

export const passport = z.object({
  version: z.literal(1), captured: time,
  sun: z.object({t: time, flux: z.number().positive().max(.1)}).nullable(),
  wind: z.object({t: time, v: z.number().min(150).max(3000), n: z.number().positive().max(200)}).nullable(),
  kp: z.object({t: time, kp: z.number().min(0).max(9)}).nullable(),
  score: track.nullable(),
  failed: z.array(z.enum(["sun","wind","kp","score"])).max(4),
  step: z.union([z.literal(0),z.literal(1),z.literal(2)]),
});
export type Passport = z.infer<typeof passport>;

export function status(p: Passport, key: "sun"|"wind"|"kp"|"score") {
  const t = key === "score" ? p.score?.latestCaptureAt : p[key]?.t;
  if (!t) return p.failed.includes(key) ? "Source failed" : "Unavailable";
  const age = p.captured - t;
  const limit = {sun:10, wind:10, kp:360, score:720}[key] * 60_000;
  const state = age < 0 ? "Clock mismatch" : age > limit ? "Stale" : "Current";
  return state + (p.failed.includes(key) ? " · refresh failed" : "");
}

export function arrival(p: Passport) {
  if (!p.wind || status(p,"wind") !== "Current") return null;
  return p.wind.t + Math.round(1000 * propagationSeconds(p.wind.v));
}

// V1 contains only ASCII keys, numbers and fixed status codes. No user URLs or HTML.
export function encodePassport(p: Passport) {
  return btoa(JSON.stringify(passport.parse(p))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/, "");
}
export function decodePassport(token: string): Passport | null {
  if (!/^[A-Za-z0-9_-]{1,2048}$/.test(token)) return null;
  try {
    return passport.parse(JSON.parse(atob(token.replaceAll("-","+").replaceAll("_","/"))));
  } catch { return null; }
}
export { track };
