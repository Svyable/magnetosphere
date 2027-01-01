import { normalizeRows, parseUtc, L1_DISTANCE_KM } from "./model";
import { assessHealth } from "./health";

export const extra = {
  proton: {
    url: "https://services.swpc.noaa.gov/json/goes/primary/integral-protons-1-day.json",
    minutes: 20,
  },
  dst: { url: "https://services.swpc.noaa.gov/products/kyoto-dst.json", minutes: 180 },
};
export function observations(kind: keyof typeof extra, raw: unknown) {
  return normalizeRows(raw)
    .flatMap((r) => {
      const stamp = r["time_tag"],
        t = parseUtc(stamp);
      if (
        typeof stamp !== "string" ||
        !/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(\.\d+)?Z?$/.test(stamp) ||
        !t ||
        new Date(t).toISOString().slice(0, 19) !== stamp.slice(0, 19).replace(" ", "T")
      )
        return [];
      const proton = kind === "proton",
        value = r[proton ? "flux" : "dst"];
      if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        (proton ? r["energy"] !== ">=10 MeV" || value < 0 || value > 1e7 : Math.abs(value) > 2000)
      )
        return [];
      if (r["quality_flag"] != null && r["quality_flag"] !== 0) return [];
      return [{ t, value }];
    })
    .sort((a, b) => a.t - b.t);
}
export function reading(
  now: number,
  t: number | null | undefined,
  minutes: number,
  value: string,
  failed = false,
) {
  if (!t || failed)
    return { t: t ?? null, status: failed ? "Refresh failed" : "Unavailable", value: null };
  const h = assessHealth({ now, observedAt: t, maxAgeMs: minutes * 60000, futureToleranceMs: 0 });
  return {
    t,
    status: h.state + " · " + h.ageMinutes + " min",
    value: h.state === "current" ? value : null,
  };
}
/** Rectangular constant speed model. See proof/Transit.lean. */
export function interval(dMin: number, dMax: number, vMin: number, vMax: number) {
  if (
    ![dMin, dMax, vMin, vMax].every((x) => Number.isFinite(x) && x > 0) ||
    dMin > dMax ||
    vMin > vMax ||
    !Number.isFinite(dMax / vMin) ||
    dMin / vMax === 0
  )
    return null;
  return { earlySeconds: dMin / vMax, lateSeconds: dMax / vMin };
}

/** Shared by issued windows and explicitly retrospective transport comparisons. */
export function transport(t: number, d: number, v: number, vMin: number, vMax: number) {
  const bounds = interval(d, d, vMin, vMax);
  if (!bounds || !(vMin <= v && v <= vMax) || !Number.isFinite(t))
    throw Error("Invalid transport inputs");
  return {
    eta: t + (1000 * d) / v,
    early: t + 1000 * bounds.earlySeconds,
    late: t + 1000 * bounds.lateSeconds,
  };
}

export type Trial = {
  id: string;
  issued: number;
  end: number;
  // Complete windows only. A null observation means a confirmed non-event.
  truth: { source: "ground-SSC" | "downstream-spacecraft"; url: string; arrival: number | null };
  // Both arms use the same preselected L1 trigger and speed envelope.
  trigger: null | {
    t: number;
    v: number;
    vMin: number;
    vMax: number;
    xKm: number;
    positionAt: number;
  };
};
export function olympics(trials: Trial[]) {
  const ids = new Set<string>();
  const pairs = trials.map(({ id, issued, end, truth, trigger: w }) => {
    const a = truth.arrival;
    if (
      !id ||
      ids.has(id) ||
      !["ground-SSC", "downstream-spacecraft"].includes(truth.source) ||
      !/^https:\/\//.test(truth.url) ||
      /omni/i.test(truth.url) ||
      ![issued, end].every(Number.isSafeInteger) ||
      end <= issued ||
      (a !== null && (!Number.isSafeInteger(a) || a <= issued || a > end))
    )
      throw Error("Invalid verification window");
    ids.add(id);
    if (
      w &&
      (!Number.isSafeInteger(w.t) ||
        !Number.isSafeInteger(w.positionAt) ||
        w.positionAt > w.t ||
        w.t - w.positionAt > 300000 ||
        w.t > issued ||
        !(w.vMin <= w.v && w.v <= w.vMax))
    )
      throw Error("Invalid input time or speed");
    return (["fixed", "position"] as const).map((method) => {
      if (!w) return { predicted: false, error: null, hit: false, event: a !== null };
      const d = method === "fixed" ? L1_DISTANCE_KM : w.xKm;
      const { eta, early, late } = transport(w.t, d, w.v, w.vMin, w.vMax);
      if (eta <= issued || eta > end) throw Error("Unscorable pair");
      return {
        predicted: true,
        event: a !== null,
        error: a === null ? null : (eta - a) / 60000,
        hit: a !== null && early <= a && a <= late,
      };
    });
  });
  return [0, 1].map((i) => {
    const rows = pairs.map((p) => p[i]!),
      matched = rows.filter((r) => r.error !== null);
    return {
      windows: rows.length,
      matched: matched.length,
      misses: rows.filter((r) => r.event && !r.predicted).length,
      falseAlarms: rows.filter((r) => !r.event && r.predicted).length,
      maeMinutes: matched.length
        ? matched.reduce((sum, r) => sum + Math.abs(r.error!), 0) / matched.length
        : null,
      coverage: matched.length ? matched.filter((r) => r.hit).length / matched.length : null,
    };
  });
}
