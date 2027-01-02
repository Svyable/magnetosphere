import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {describe,it,expect} from "vitest";
import {GEOS_W,GEOS_H,GEOS_SHA,GEOS_LAYERS,parseGeos,geosSample,geosPixels,geosColor,geosAge,geosPeriod,geosFrameIndex,type GeosLayer,type GeosFrame} from "./geos-atmosphere";
import {readJourneySelection,writeGeosSelection} from "./journey";
const source=(layer:GeosLayer)=>readFileSync(new URL("../../../public/data/geos/v1/"+layer+".json",import.meta.url));
describe("bounded archived NASA GEOS-FP source fields",()=>{
 it("verifies exact packet SHA and authentic nine source frame bounds",()=>{
  const maxima={salt:[.45853183,.40579823,.38578546],dust:[1.111448,1.1329355,.9835201],aerosols:[2.7526197,2.608068,3.0260432]};
  for(const layer of Object.keys(GEOS_LAYERS) as GeosLayer[]){
   const bytes=source(layer);expect(createHash("sha256").update(bytes).digest("hex")).toBe(GEOS_SHA[layer]);
   const d=parseGeos(JSON.parse(bytes.toString("utf8")),layer);expect(d.sourceIndices).toEqual([2468,2470]);expect(d.frames.map(f=>f.centerUtc)).toEqual(["2027-01-01T13:30:00Z","2027-01-01T16:30:00Z","2027-01-01T19:30:00Z"]);
   for(const [i,frame] of d.frames.entries()){expect(frame.valid).toBe(13104);expect(frame.values.length).toBe(GEOS_W*GEOS_H);expect(frame.max).toBeCloseTo(maxima[layer][i]!,5);}
  }
 });
 it("fails closed for wrong frame, variable, units, index, payload size or value",()=>{
  const raw=JSON.parse(source("salt").toString("utf8"));
  for(const patch of [{lat:{origin:90,step:-2}},{lon:{origin:0,step:2.5}},{variable:"TOTEXTTAU"},{units:"kg/m3"},{sourceIndices:[1,3]},{source:"https://example.org"},{frames:[]},{frames:[{...raw.frames[0],centerUtc:"2027-01-01T14:30:00Z"},...raw.frames.slice(1)]}])expect(()=>parseGeos({...raw,...patch},"salt")).toThrow();
  const values=Buffer.from(raw.frames[0].values,"base64");values.writeFloatLE(-1,0);
  expect(()=>parseGeos({...raw,frames:[{...raw.frames[0],values:values.toString("base64")},...raw.frames.slice(1)]},"salt")).toThrow();
 });
 it("uses geographic source nodes, exact seam and north-first texture",()=>{
  const values=new Float32Array(GEOS_W*GEOS_H);values.fill(NaN);values[0]=.01;values[(GEOS_H-1)*GEOS_W]=.2;values[45*GEOS_W+108]=.125;
  const frame:GeosFrame={layer:"salt",centerUtc:"2027-01-01T19:30:00Z",values,min:.01,max:.2,valid:3};
  expect(geosSample(frame,-90,-180)).toBeCloseTo(.01);expect(geosSample(frame,90,180)).toBeCloseTo(.2);expect(geosSample(frame,0,90)).toBeCloseTo(.125);expect(geosSample(frame,0,-90)).toBeNull();expect(geosSample(frame,91,0)).toBeNull();
  const px=geosPixels(frame);expect([...px.slice(0,4)]).toEqual(geosColor("salt",values[(GEOS_H-1)*GEOS_W]!));expect([...px.slice((GEOS_H-1)*GEOS_W*4,(GEOS_H-1)*GEOS_W*4+4)]).toEqual(geosColor("salt",values[0]!));
  expect(geosColor("salt",null)).toEqual([0,0,0,0]);expect(geosColor("salt",1)).toEqual(geosColor("salt",.25));
 });
 it("keeps source model period, stale age and share state independent",()=>{
  expect(geosPeriod("2027-01-01T19:30:00Z")).toBe("2027-01-01 18:00 → 2027-01-01 21:00 UTC");
  expect(geosAge("2027-01-01T19:30:00Z",Date.parse("2027-01-02T04:47:39Z"))).toBe("Recent archived field");
  expect(geosAge("2027-01-01T19:30:00Z",Date.parse("2027-01-03T04:47:39Z"))).toBe("Older archived field");
  expect(geosAge("2027-01-01T19:30:00Z",Date.parse("2027-01-01T04:00:00Z"))).toBe("Clock mismatch");expect(geosFrameIndex(999,3)).toBe(2);
  const q=new URLSearchParams("view=journey&journeyEvent=may-2024&journeyStage=1&geos=salt&geosFrame=2&geosArchive=v1");
  const s=readJourneySelection(q);expect(s).toMatchObject({atmosphere:"salt",geosFrame:2,event:"may-2024",stage:1});const out=new URLSearchParams();writeGeosSelection(out,s);expect(out.get("geosArchive")).toBe("v1");expect(out.get("geosFrame")).toBe("2");expect(readJourneySelection(new URLSearchParams("geos=dust&geosArchive=unknown")).atmosphere).toBeUndefined();writeGeosSelection(out,{event:null,stage:0});expect(out.toString()).toBe("");
 });
});
