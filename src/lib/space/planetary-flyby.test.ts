import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {describe,it,expect} from "vitest";
import {FLYBYS,parseFlyby,measure,segments,flybyId,flybySample,type FlybyProduct} from "./planetary-flyby";
import {readJourneySelection} from "./journey";
const local=(name:string)=>readFileSync(new URL("../../../public/data/planetary/juno/"+name,import.meta.url));
function load(p:FlybyProduct){const raw=local(p.file),label=local(p.labelFile);expect(raw.byteLength).toBe(p.bytes);expect(label.byteLength).toBe(p.labelBytes);expect(createHash("md5").update(raw).digest("hex")).toBe(p.md5);expect(createHash("sha256").update(raw).digest("hex")).toBe(p.sha256);expect(createHash("sha256").update(label).digest("hex")).toBe(p.labelSha256);return parseFlyby(raw.toString("ascii"),label.toString("ascii"),p)}
describe("calibrated one-minute Juno MAG products",()=>{
 it("matches archive checksums and PJ46 measured chronology, extrema, and gap",()=>{
  const p=FLYBYS.pj46,rows=load(p);expect(rows).toHaveLength(658);
  expect(new Date(rows[0]!.t).toISOString()).toBe("2022-11-06T17:21:44.289Z");expect(new Date(rows.at(-1)!.t).toISOString()).toBe("2022-11-07T04:20:27.996Z");
  const max=rows.reduce((a,b)=>measure(a).mag>measure(b).mag?a:b),min=rows.reduce((a,b)=>measure(a).distance<measure(b).distance?a:b);
  expect(new Date(max.t).toISOString()).toBe("2022-11-06T21:34:23.995Z");expect(measure(max).mag).toBeCloseTo(674506.37647,3);
  expect(new Date(min.t).toISOString()).toBe("2022-11-06T21:38:23.996Z");expect(measure(min).distance/p.radiusKm).toBeCloseTo(1.022585,5);
  const split=segments(rows);expect(split.map(g=>g.length)).toEqual([163,495]);expect(split[1]![0]!.t-split[0]!.at(-1)!.t).toBe(157001);
 });
 it("replays Ganymede in its own frame and sensor, not Jupiter or Earth",()=>{
  const p=FLYBYS.ganymede,rows=load(p);expect(rows).toHaveLength(119);expect(segments(rows).map(g=>g.length)).toEqual([119]);
  expect(new Date(rows[0]!.t).toISOString()).toBe("2021-06-07T15:56:37.993Z");expect(new Date(rows.at(-1)!.t).toISOString()).toBe("2021-06-07T17:54:38.000Z");
  const max=rows.reduce((a,b)=>measure(a).mag>measure(b).mag?a:b),min=rows.reduce((a,b)=>measure(a).distance<measure(b).distance?a:b);
  expect(max.t).toBe(min.t);expect(new Date(min.t).toISOString()).toBe("2021-06-07T16:56:38.005Z");expect(measure(min).distance).toBeCloseTo(3717.02498,3);expect(measure(max).mag).toBeCloseTo(321.61333,3);
  expect(p.sensor).toBe("Inboard FGM");expect(FLYBYS.pj46.sensor).toBe("Outboard FGM");
 });
 it("fails closed on missing, changed frame, units, checksum, count, sensor, or order",()=>{
  for(const p of Object.values(FLYBYS)){
   const raw=local(p.file).toString("ascii"),label=local(p.labelFile).toString("ascii");
   expect(()=>parseFlyby("",label,p)).toThrow();
   expect(()=>parseFlyby(raw.replaceAll(p.command,p.command.replace("-pc","-xx")),label,p)).toThrow();
   expect(()=>parseFlyby(raw,label.replace('"NT"','"KM"'),p)).toThrow();
   expect(()=>parseFlyby(raw,label.replace(p.md5,"0".repeat(32)),p)).toThrow();
   expect(()=>parseFlyby(raw,label,{...p,rows:p.rows+1})).toThrow();
   expect(()=>parseFlyby(raw.replaceAll(p.sensorToken,p.sensorToken.replace("b","x")),label,p)).toThrow();
   const lines=raw.slice(p.headerBytes).split("\r\n");const a=lines[1]!,b=lines[2]!;lines[1]=b;lines[2]=a;
   expect(()=>parseFlyby(raw.slice(0,p.headerBytes)+lines.join("\r\n"),label,p)).toThrow();
  }
 });
 it("validates share state without changing atlas date",()=>{
  expect(flybyId("unknown")).toBeUndefined();expect(flybySample(999,658)).toBe(657);expect(flybySample(-1,658)).toBe(0);expect(flybySample(undefined,0)).toBe(0);expect(segments([])).toEqual([]);
  expect(readJourneySelection(new URLSearchParams("planet=jupiter&planetDate=2024-05-10&flyby=pj46&flybySample=255"))).toEqual({event:null,stage:0,planet:"Jupiter",planetDate:"2024-05-10",flyby:"pj46",flybySample:255});
  expect(readJourneySelection(new URLSearchParams("planet=mars&flyby=pj46&flybySample=255"))).toEqual({event:null,stage:0,planet:"Mars"});
 });
});
