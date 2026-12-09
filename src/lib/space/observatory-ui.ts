import type { Freshness } from "./model";

/** A failed refresh is different from an expired observation. Never promote cached data. */
export function feedDisplay(status: Freshness, refreshFailed: boolean): string {
  if (status === "live") return refreshFailed ? "current · refresh failed" : "current";
  if (status === "stale") return refreshFailed ? "stale · refresh failed" : "stale";
  if (status === "disconnected" || refreshFailed) return "unavailable";
  return "loading";
}

/** Explicit source-clock bounds for an optional overlay; never substitute data. */
export function overlayCurrent(at: number | null, now: number, maxAge: number): boolean {
  return at !== null && Number.isFinite(at) && Number.isFinite(now) &&
    Number.isFinite(maxAge) && maxAge >= 0 && at <= now + 60_000 && now - at <= maxAge;
}

export function layerDisplay(selected: boolean, forced: boolean, hidden: string | null, kind: string): string {
  if (forced) return "scenario model · forced on";
  if (!selected) return kind;
  return hidden ? "hidden · " + hidden : kind;
}
