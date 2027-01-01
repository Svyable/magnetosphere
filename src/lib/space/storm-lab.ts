import { publishedInBin } from "./arrival-study";
import {
  MAY_GROUND_START,
  MAY_GROUND_END,
  parseGroundArchive,
  type MayGroundArchive,
} from "./may-2024-ground";
import { parseArchivedKp } from "./event-kp-archive";
import { historicalKpSlots, HISTORICAL_WINDOWS } from "./historical-kp";

export const storms = [
  {
    id: "may-2024",
    name: "May 2024",
    hash: "812d507c764e07dd9439608dfc368844a11ace98ab515a463398ec298fd40c10",
  },
  {
    id: "st-patricks-2015",
    name: "St Patrick’s 2015",
    hash: "0e4c2280b5c319cfa1d99d2a8325c6d9001679c84e3d0d6a1cb079ececd00605",
  },
  {
    id: "feb-2022",
    name: "February 2022",
    hash: "f5164300af268b60c7103dc4e503a05747cd2893a660b9e114b7b8bffb63df63",
  },
  {
    id: "halloween-2003",
    name: "Halloween 2003",
    hash: "1c73d6ea6865b7c67401ba357c8f8d2c429ae09122e7fd3161fae9392a9bcfd6",
  },
  {
    id: "bastille-2000",
    name: "Bastille 2000",
    hash: "1905182baf5a4c01e27c3306f453685ab365cc0059f61f7551982c136fc0d77f",
  },
  {
    id: "quebec-1989",
    name: "Québec 1989",
    hash: "9aba784e67bf3c08dc7d84b8148558a7c18ee7e5fdc432388e3ebec7d0b538be",
  },
];
export async function reconstruct(storm: (typeof storms)[number], bytes: ArrayBuffer) {
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  if (digest !== storm.hash) throw Error("Archive changed");
  const raw = JSON.parse(new TextDecoder().decode(bytes));
  const data = parseArchivedKp(raw, storm.id);
  const [start, end] = HISTORICAL_WINDOWS[storm.id]!;
  const slots = historicalKpSlots(start, end, data.rows);
  const days = Array.from({ length: slots.length / 8 }, (_, i) =>
    slots.slice(8 * i, 8 * i + 8),
  ).filter((day) => day.every((s) => s.reading));
  const peak = (day: typeof slots) => Math.max(...day.map((r) => r.reading!.kp));
  const chronological = [...days];
  days.sort((a, b) => peak(a) - peak(b));
  if (!days.length || peak(days.at(-1)!) < 5) throw Error("No complete comparison");
  return {
    raw,
    reference: days[0]!,
    quiet: peak(days[0]!) < 3,
    storm: days.at(-1)!,
    days: chronological,
    digest,
    source: data.sourceUrl,
  };
}

export const sitkaHash = "e01aedd7e6faa24b53e8ca11fc940fb2f855eb2f036aa63ec2c1b31b11b694aa";

export async function sitka(bytes: ArrayBuffer) {
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  if (digest !== sitkaHash) throw Error("Station archive changed");
  return parseGroundArchive(JSON.parse(new TextDecoder().decode(bytes)), "SIT");
}

export function evidenceAt(start: number, station?: MayGroundArchive) {
  if (start < Date.parse(MAY_GROUND_START) || start >= Date.parse(MAY_GROUND_END)) return null;
  const within = (stamp: number) => start <= stamp && stamp < start + 10800000;
  const samples = station?.samples.filter((s) => within(s.t)) ?? [];
  const optical = within(Date.UTC(2024, 4, 11, 0, 4))
    ? {
        source: "https://doi.org/10.1029/2024GL110632",
        credit: "Karan et al. (2024), Figs. 1 and 4",
        observation:
          "Río Grande all-sky images show enhanced 630 nm auroral emission at 00:04–00:37 UTC, with cloud gaps. GOLD imaged the aurora at 00:22 UTC.",
        context: "The study reports Dst near −400 nT around 03:00 UTC. The time is approximate.",
      }
    : null;
  return {
    optical,
    shock: publishedInBin(start),
    opticalWindow: "2024-05-11T00:04:00Z",
    source: station?.sourceUrl ?? null,
    stationSHA256: sitkaHash,
    samples,
    rangeNt:
      samples.length === 36
        ? Math.max(...samples.map((s) => s.h)) - Math.min(...samples.map((s) => s.h))
        : null,
  };
}
