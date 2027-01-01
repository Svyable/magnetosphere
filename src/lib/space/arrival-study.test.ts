import { it, expect, vi, afterEach } from "vitest";
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { readStudy, studyFile, replicationFile, groundResponse, report } from "./arrival-study";
afterEach(() => {
  vi.unstubAllGlobals();
});
function load() {
  vi.stubGlobal("crypto", webcrypto);
  return new Uint8Array(readFileSync("public/" + studyFile));
}
it("reproduces independent raw CDF and station calculations, separating published cases", async () => {
  const { test, summary, cases } = await readStudy(load().buffer);
  expect(test.filter((r) => r.row.wind)).toHaveLength(20);
  expect(test.filter((r) => !r.row.wind)).toHaveLength(20);
  expect(summary).toMatchObject({
    windows: 40,
    matches: 2,
    negative: 13,
    misses: 2,
    falseAlarms: 3,
    abstained: 9,
    incomplete: 11,
    outside: 0,
  });
  const hits = test.filter((r) => r.status === "Match");
  expect(hits.map((r) => r.observed)).toEqual(
    ["2023-09-17T02:34Z", "2023-11-05T12:32Z"].map((x) => Date.parse(x)),
  );
  expect(hits.map((r) => r.ground?.votes)).toEqual([
    ["BOU", "FRD"],
    ["BOU", "FRD", "HON"],
  ]);
  expect(summary.methods[0]?.maeMinutes).toBeCloseTo(8.2791287, 6);
  expect(summary.methods[1]?.maeMinutes).toBeCloseTo(3.33542156, 6);
  expect(summary.methods.map((x) => x.covered)).toEqual([0, 1]);
  expect(cases.map((r) => (r.observed! - r.t) / 60000)).toEqual([25, 24, 28]);
  expect(cases[2]!.arms![1]!.error).toBeCloseTo(6.10817, 4);
  expect(report([]).methods[0]!.maeMinutes).toBeNull();
});
it("never counts missing minutes as negatives and includes exact threshold endpoints", () => {
  const sites = ["BOU", "FRD", "HON"].map((code) => ({
    code,
    url: "",
    hMilliNt: Array<number | null>(113).fill(21000000),
  }));
  sites[0]!.hMilliNt[112] = 21010000;
  expect(groundResponse(sites)).toBeNull();
  sites[1]!.hMilliNt[112] = 21010000;
  expect(groundResponse(sites)?.delay).toBe(120);
  sites[2]!.hMilliNt[1] = null;
  expect(groundResponse(sites)).toBeUndefined();
});
it("rejects an altered observation before scoring", async () => {
  const bytes = load();
  bytes[52] = 42;
  await expect(readStudy(bytes.buffer)).rejects.toThrow("Unrecognized archive");
});

it("reproduces the independent Wind replication without pooling controls or SSCs", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const bytes = new Uint8Array(readFileSync("public/" + replicationFile));
  const { test, summary, cases, paired } = await readStudy(bytes.buffer, true);
  expect(cases).toEqual([]);
  expect(test.every((r) => r.row.wind && !r.ssc)).toBe(true);
  expect(summary).toMatchObject({
    windows: 221,
    matches: 26,
    falseAlarms: 58,
    incomplete: 8,
    abstained: 129,
    outside: 0,
    misses: null,
    negative: null,
  });
  expect(summary.methods[0]!.maeMinutes).toBeCloseTo(8.91706142453, 6);
  expect(summary.methods[1]!.maeMinutes).toBeCloseTo(8.09738034509, 6);
  expect(summary.methods.map((m) => m.covered)).toEqual([5, 4]);
  expect(paired).toMatchObject({ positionWins: 13, fixedWins: 13, ties: 0 });
  expect(paired!.minutes).toBeCloseTo(0.8196810794, 6);
  const folds = paired!.omitYear.map((x) => x.minutes!);
  expect(Math.min(...folds)).toBeCloseTo(0.3074586165, 6);
  expect(Math.max(...folds)).toBeCloseTo(1.2227173254, 6);
  await expect(readStudy(bytes.buffer)).rejects.toThrow("Unrecognized archive");
  bytes[25] = 0;
  await expect(readStudy(bytes.buffer, true)).rejects.toThrow("Unrecognized archive");
});
