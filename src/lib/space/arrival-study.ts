import { transport } from "./impact";
import { L1_DISTANCE_KM } from "./model";

export const studyHash = "290574900166af51f6aded0c91e3ee85b02775dbd510aa6ad34921cfbd9a3c61";
export const studyFile = "data/arrivals/wind-2023-v1.json";
export const protocol =
  "https://github.com/Svyable/magnetosphere/blob/6fc41f020588a3e6619b88de203c6abc6c71410a/ARRIVAL-PROTOCOL.md";
const minute = 60000;
// Ground SSC times are approximate to the minute. These are illustrative only.
const published: Record<string, { utc: string; label: string; url: string }> = {
  "2015-06-22T18:08:00Z": {
    utc: "2015-06-22T18:33:00Z",
    label: "Third SSC · SYM-H study",
    url: "https://doi.org/10.1029/2018JA026309",
  },
  "2024-03-24T14:13:00Z": {
    utc: "2024-03-24T14:37:00Z",
    label: "SSC · Reeve, March report",
    url: "https://reeve.com/Documents/Articles%20Papers/Reeve_GeomagStorm_24Mar2024.pdf",
  },
  "2024-05-10T16:37:00Z": {
    utc: "2024-05-10T17:05:00Z",
    label: "SSC · Kakioka H",
    url: "https://doi.org/10.3847/1538-4357/ad9335",
  },
};
export function publishedInBin(start: number) {
  const match = Object.entries(published).find(
    ([, event]) => Date.parse(event.utc) >= start && Date.parse(event.utc) < start + 10800000,
  );
  return match ? { wind: match[0], ...match[1] } : null;
}
type Spectrum = { at: string; flag: number; xRe?: number; v?: number; sigma?: number };
type Site = { code: string; url: string; hMilliNt: (number | null)[] };
type Window = {
  anchor: string;
  wind: null | { url: string; sha256: string; spectra: Spectrum[] };
  sites?: Site[];
};

export function groundResponse(sites: Site[]) {
  if (sites.map((s) => s.code).join(",") !== "BOU,FRD,HON") throw Error("Unexpected stations");
  if (
    sites.some(
      (s) =>
        s.hMilliNt.length !== 113 ||
        s.hMilliNt.some((h) => h === null || !Number.isSafeInteger(h) || h <= 0 || h >= 80000000),
    )
  )
    return undefined;
  for (let i = 3; i < 113; i++) {
    const votes = sites.filter(({ hMilliNt: h }) => h[i]! - h[i - 3]! >= 10000);
    if (votes.length >= 2) return { delay: i + 8, votes: votes.map((s) => s.code) };
  }
  return null;
}

function evaluate(row: Window) {
  const t = Date.parse(row.anchor),
    ssc = published[row.anchor];
  // In the replication no ground window was requested for a speed abstention.
  const ground = ssc || !row.sites ? undefined : groundResponse(row.sites);
  const observed = ssc ? Date.parse(ssc.utc) : ground ? t + ground.delay * minute : null;
  const sample = row.wind?.spectra.find((s) => s.flag === 10 && s.v !== undefined);
  const common = { row, ssc, t, ground, observed, sample };
  if (!row.sites && !ssc) {
    if (sample || !row.wind) throw Error("Missing station archive");
    return { ...common, status: "Abstained", arms: null };
  }
  if (!ssc && ground === undefined) return { ...common, status: "Incomplete ground", arms: null };
  if (!row.wind) return { ...common, status: ground ? "Miss" : "Correct negative", arms: null };
  if (!sample) return { ...common, status: "Abstained", arms: null };
  const { xRe, v, sigma } = sample;
  if (
    !xRe ||
    !(xRe > 100 && xRe < 350) ||
    !v ||
    !(v >= 150 && v <= 3000) ||
    !sigma ||
    !(sigma > 0 && sigma < v) ||
    !(Date.parse(sample.at) >= t && Date.parse(sample.at) < t + 5 * minute)
  )
    throw Error("Invalid spectrum");
  const arms = [L1_DISTANCE_KM, xRe * 6371].map((km) => {
    const p = transport(t, km, v, v - sigma, v + sigma);
    return {
      ...p,
      km,
      error: observed === null ? null : (p.eta - observed) / minute,
      covered: observed !== null && p.early <= observed && observed <= p.late,
    };
  });
  const outside = arms.some((p) => p.eta <= t + 10 * minute || p.eta > t + 120 * minute);
  return {
    ...common,
    status: outside ? "Outside window" : observed === null ? "False alarm" : "Match",
    arms,
  };
}
export type Evaluated = ReturnType<typeof evaluate>;

export function report(rows: Evaluated[]) {
  const count = (name: string) => rows.filter((r) => r.status === name).length;
  const matched = rows.filter((r) => r.status === "Match");
  return {
    windows: rows.length,
    matches: matched.length,
    misses: count("Miss"),
    falseAlarms: count("False alarm"),
    negative: count("Correct negative"),
    abstained: count("Abstained"),
    incomplete: count("Incomplete ground"),
    outside: count("Outside window"),
    methods: ["Fixed", "GSE x"].map((method, i) => {
      const samples = matched.map((r) => r.arms![i]!);
      const mean = (f: (x: (typeof samples)[number]) => number) =>
        samples.length ? samples.reduce((s, x) => s + f(x), 0) / samples.length : null;
      return {
        method,
        maeMinutes: mean((x) => Math.abs(x.error!)),
        biasMinutes: mean((x) => x.error!),
        covered: samples.filter((x) => x.covered).length,
      };
    }),
  };
}

export const replicationFile = "data/arrivals/wind-2005-22-v2.json";
const replicationHash = "5a1396fd3ea423c5e3ad273dd625db19269e17026db5430320aa903ee905e426";
const replicationRules =
  "https://github.com/Svyable/magnetosphere/blob/e913eb57ec038caf5e26a4b1cc2369e7be6ce884/ARRIVAL-REPLICATION.md";

export function pairedReduction(rows: Evaluated[]) {
  const pairs = rows
    .filter((r) => r.status === "Match")
    .map((r) => ({
      year: r.row.anchor.slice(0, 4),
      gain: Math.abs(r.arms![0]!.error!) - Math.abs(r.arms![1]!.error!),
    }));
  const meanWithout = (year?: string) => {
    const kept = pairs.filter((p) => p.year !== year);
    return kept.length ? kept.reduce((sum, p) => sum + p.gain, 0) / kept.length : null;
  };
  return {
    minutes: meanWithout(),
    positionWins: pairs.filter((p) => p.gain > 0).length,
    fixedWins: pairs.filter((p) => p.gain < 0).length,
    ties: pairs.filter((p) => p.gain === 0).length,
    omitYear: [...new Set(pairs.map((p) => p.year))].map((year) => ({
      year,
      minutes: meanWithout(year),
    })),
  };
}

export async function readStudy(bytes: ArrayBuffer, replication = false) {
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  if (digest !== (replication ? replicationHash : studyHash)) throw Error("Unrecognized archive");
  const windows: Window[] = JSON.parse(new TextDecoder().decode(bytes));
  if (replication) {
    if (
      windows.length !== 221 ||
      windows.some(
        (w, i) =>
          !w.wind ||
          !(
            Date.parse(w.anchor) >= Date.UTC(2005, 0) && Date.parse(w.anchor) < Date.UTC(2023, 0)
          ) ||
          w.anchor.startsWith("2015-06-22") ||
          (i > 0 && w.anchor <= windows[i - 1]!.anchor),
      )
    )
      throw Error("Unexpected replication cohort");
    const test = windows.map(evaluate);
    return {
      digest,
      protocol: replicationRules,
      cases: [],
      test,
      summary: { ...report(test), misses: null, negative: null },
      paired: pairedReduction(test),
    };
  }
  if (new Set(windows.map((w) => w.anchor)).size !== 43 || windows.length !== 43)
    throw Error("Unexpected cohort");
  const rows = windows.map(evaluate);
  const cases = rows.filter((x) => x.ssc);
  const test = rows.filter((x) => !x.ssc).sort((a, b) => a.t - b.t);
  if (cases.length !== 3 || test.some((x) => !x.row.anchor.startsWith("2023-")))
    throw Error("Invalid split");
  return { digest, protocol, cases, test, summary: report(test), paired: null };
}
