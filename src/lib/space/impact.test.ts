import { webcrypto } from "node:crypto";
import { vi, afterEach } from "vitest";
afterEach(() => {
  vi.unstubAllGlobals();
});
import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { interval, olympics, observations, reading, type Trial } from "./impact";
import { storms, reconstruct } from "./storm-lab";
import { propagationSeconds } from "./model";
import { evaluateJson, AUDIT_SPECS } from "./feed-audit";
it("matches Lean controls, existing fixed ETA and independent cross products", () => {
  for (const row of readFileSync("proof/controls.csv", "utf8").trim().split("\n")) {
    const [l, u, m, M, earlySeconds, lateSeconds] = row.split(",").map(Number) as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    expect(interval(l, u, m, M)).toEqual({ earlySeconds, lateSeconds });
    expect(earlySeconds * M).toBe(l);
    expect(lateSeconds * m).toBe(u);
  }
  expect(interval(1500000, 1500000, 500, 500)?.earlySeconds).toBe(propagationSeconds(500));
  for (const v of [0, -1, NaN, Infinity, 601]) expect(interval(1, 2, v, 600)).toBeNull();
  expect(interval(2, 1, 400, 600)).toBeNull();
  for (let d = 1400000; d <= 1600000; d += 10000)
    for (let v = 400; v <= 700; v += 10) {
      expect(d >= 2000 * v && d <= 4000 * v).toBe(true);
    }
});
it("keeps real zeros, rejects wrong bands, malformed dates, flags, stale, future and failed refreshes", () => {
  const row = { time_tag: "2026-12-31T12:00:00", energy: ">=10 MeV", flux: 0, dst: -40 };
  const t = Date.parse(row.time_tag + "Z");
  expect(
    observations("proton", [
      row,
      { ...row, quality_flag: 1 },
      { ...row, energy: ">=1 MeV" },
      { ...row, flux: -1 },
    ]),
  ).toEqual([{ t, value: 0 }]);
  expect(
    observations("dst", [row, { ...row, dst: 99999 }, { ...row, time_tag: "2026-02-31T00:00:00" }]),
  ).toEqual([{ t, value: -40 }]);
  for (const spec of AUDIT_SPECS.filter((s) => ["proton", "dst"].includes(s.id))) {
    expect(evaluateJson(spec, [row], t).status).toBe("current");
    expect(evaluateJson(spec, [row], t + 86400000).status).toBe("stale");
  }
  expect(reading(t, t, 20, "0").value).toBe("0");
  expect(reading(t, t, 20, "0", true).value).toBeNull();
  expect(reading(t, t + 1, 20, "0").value).toBeNull();
  expect(reading(t, t - 1200001, 20, "0").value).toBeNull();
});
it("scores both methods against the same synthetic controls only", () => {
  const trial: Trial = {
    id: "a",
    issued: 1000000,
    end: 6000000,
    truth: { source: "ground-SSC", url: "https://example.invalid/control", arrival: 3800000 },
    trigger: { t: 1000000, positionAt: 1000000, v: 500, vMin: 490, vMax: 510, xKm: 1400000 },
  };
  const rows = [
    trial,
    { ...trial, id: "b", trigger: null },
    { ...trial, id: "c", truth: { ...trial.truth, arrival: null } },
  ];
  const [fixed, pos] = olympics(rows);
  expect(fixed).toEqual({
    windows: 3,
    misses: 1,
    falseAlarms: 1,
    matched: 1,
    coverage: 0,
    maeMinutes: 10 / 3,
  });
  expect(pos).toEqual({ ...fixed, coverage: 1, maeMinutes: 0 });
  expect(olympics([])[0]?.coverage).toBeNull();
  expect(() =>
    olympics([{ ...trial, truth: { ...trial.truth, url: "https://omniweb.gsfc.nasa.gov/" } }]),
  ).toThrow();
  expect(() => olympics([{ ...trial, issued: 999999 }])).toThrow();
});
it.each(storms)("verifies $id and rejects tampering", async (storm) => {
  vi.stubGlobal("crypto", webcrypto);
  const bytes = new Uint8Array(readFileSync("public/data/event-kp/" + storm.id + ".json"));
  const d = await reconstruct(storm, bytes.buffer);
  expect(d.reference.every((s) => s.reading!.kp < 3)).toBe(d.quiet);
  expect(d.quiet).toBe(["may-2024", "st-patricks-2015", "feb-2022"].includes(storm.id));
  expect(d.days.flat()).toHaveLength(d.raw.expectedBins);
  expect(d.storm.some((s) => s.reading!.kp >= 5)).toBe(true);
  bytes[0] = 0;
  await expect(reconstruct(storm, bytes.buffer)).rejects.toThrow();
});
import { evidenceAt, sitka } from "./storm-lab";
it("keeps the optical window separate from local magnetic coverage", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const bytes = new Uint8Array(readFileSync("public/data/may-2024-ground/SIT.json"));
  const s = await sitka(bytes.buffer);
  const t = Date.UTC(2024, 4, 11);
  expect(evidenceAt(t, s)?.optical?.credit).toContain("Karan");
  expect(evidenceAt(t + 10800000, s)?.optical).toBeNull();
  expect(evidenceAt(t, s)?.samples.length).toBe(36);
  expect(evidenceAt(t, { ...s, samples: s.samples.filter((r) => r.t !== t) })?.rangeNt).toBeNull();
  expect(evidenceAt(t - 10800000, s)?.optical).toBeNull();
  expect(evidenceAt(Date.UTC(2024, 4, 10, 15), s)?.shock?.utc).toBe("2024-05-10T17:05:00Z");
  expect(evidenceAt(Date.UTC(2024, 4, 13), s)).toBeNull();
});
