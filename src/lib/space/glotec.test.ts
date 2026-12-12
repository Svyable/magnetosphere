import {describe,it,expect} from "vitest";
import {GLOTEC_BASE,tecRefs,parseTec,sampleTec,tecCellIndex,gpsL1VerticalDelay,tecRgb} from "./glotec";
const tag="2026-12-11T03:05:00Z",t=Date.parse(tag),url="/products/glotec/geojson_2d_urt/glotec_icao_20261211T030500Z.geojson",ref={t,url:GLOTEC_BASE+url};
// Synthetic complete grid exercises registration and missing values; the first
// south-polar sample is transcribed from NOAA audit run 48706557375, not live data.
function fixture(){
 const features=Array.from({length:5184},(_,i)=>({type:"Feature",geometry:{type:"Point",coordinates:[-177.5+(i%72)*5,-88.75+Math.floor(i/72)*2.5]},properties:{tec:20,hmF2:300,NmF2:3e11,quality_flag:0}}));
 features[0]!.properties={tec:10.343649131802223,hmF2:295.7739946388093,NmF2:321680244772.0049,quality_flag:0};
 return {type:"FeatureCollection",time_tag:tag,product:"GloTEC Total Electron Content",cadence:10,metadata:{variables:{tec:{units:"TECU"},hmF2:{units:"km"},NmF2:{units:"el/m^3"}}},features};
}
describe("GloTEC model validation",()=>{
 it("allowlists NOAA paths and checks the UTC filename",()=>{
  expect(tecRefs([{url,time_tag:tag},{url:"https://example.org"+url,time_tag:tag},{url,time_tag:"2026-12-11T03:15:00Z"},{url,time_tag:tag}],t)).toEqual([ref]);
  expect(tecRefs([{url,time_tag:tag}],t-120000)).toEqual([]);
 });
 it("places the audited southern cell in the correct geographic row and wraps the antimeridian",()=>{
  const grid=parseTec(fixture(),ref);
  expect(grid.count).toBe(5184);
  expect(tecCellIndex(-88.75,-177.5)).toBe(5112);
  expect(sampleTec(grid,-90,-180)?.tec).toBeCloseTo(10.343649,6);
  expect(sampleTec(grid,-90,180)).toEqual(sampleTec(grid,-90,-180));
  expect(sampleTec(grid,90,-180)?.tec).toBe(20);
  expect(sampleTec(grid,91,0)).toBeNull();
 });
 it("rejects schema drift, duplicates and time mismatches",()=>{
  expect(()=>parseTec({...fixture(),time_tag:"2026-12-11T03:15:00Z"},ref)).toThrow();
  const f=fixture();f.features[1]=f.features[0]!;
  expect(()=>parseTec(f,ref)).toThrow(/duplicate/);
  const g=fixture();g.metadata.variables.tec.units="m";
  expect(()=>parseTec(g,ref)).toThrow(/units/);
 });
 it("preserves zero and missing values without interpolation",()=>{
  const f=fixture();f.features[0]!.properties.tec=-999;f.features[1]!.properties.tec=0;
  const grid=parseTec(f,ref);
  expect(grid.count).toBe(5183);
  expect(sampleTec(grid,-88.75,-177.5)).toBeNull();
  expect(sampleTec(grid,-88.75,-172.5)?.tec).toBe(0);
 });
 it("uses first-order GPS L1 group delay and fixed bounded colors",()=>{
  expect(gpsL1VerticalDelay(1)).toBeCloseTo(.16237,4);
  expect(gpsL1VerticalDelay(0)).toBe(0);
  expect(tecRgb(300)).toEqual(tecRgb(100));
 });
});
