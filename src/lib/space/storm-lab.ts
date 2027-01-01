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
  days.sort((a, b) => peak(a) - peak(b));
  if (!days.length || peak(days[0]!) >= 3 || peak(days.at(-1)!) < 5)
    throw Error("No complete comparison");
  return { raw, quiet: days[0]!, storm: days.at(-1)!, digest, source: data.sourceUrl };
}
