import {describe,expect,it} from "vitest";
import {IONO_MAPS,ionoMap,ionoRequestUrl,settleImage} from "./ionosphere";
describe("ionosphere official product imagery",()=>{
 it("uses a fixed allowlist and safe default",()=>{
  expect(ionoMap("https://example.com").id).toBe("tec");
  expect(new Set(IONO_MAPS.map(m=>m.id)).size).toBe(IONO_MAPS.length);
  expect(IONO_MAPS.every(m=>m.url.startsWith("https://services.swpc.noaa.gov/images/"))).toBe(true);
 });
 it("keeps each model threshold distinct",()=>{
  expect(ionoMap("drap").note).toContain("1 dB");
  expect(ionoMap("north").note).toContain("10 dB");
  expect(ionoMap("south").note).toContain("10 dB");
 });
 it("refreshes only the allowlisted image and ignores late completion after timeout",()=>{
  expect(ionoRequestUrl(ionoMap("tec"),123)).toBe(ionoMap("tec").url+"?refresh=123");
  expect(settleImage("loading","loaded")).toBe("loaded");
  expect(settleImage("loading","unavailable")).toBe("unavailable");
  expect(settleImage("unavailable","loaded")).toBe("unavailable");
 });
});
