import {describe,expect,it} from "vitest";
import {fieldBearing,alongBearing,greatCircleKm,nearestField,tangentVector,vectorCells,glyphLength} from "./geoelectric-vectors";
import {parseEfield,type EPoint} from "./geoelectric";
import fixture from "./fixtures/efield-InterMagEarthScope-20261124T184830.json";
const p=(lat:number,lon:number,ex:number,ey:number):EPoint=>({lat,lon,ex,ey,mag:Math.hypot(ex,ey),quality:5,distKm:100});
describe("geoelectric vector geometry",()=>{
 it("has correct true-north clockwise bearings and signed components",()=>{
  expect([fieldBearing(p(0,0,1,0)),fieldBearing(p(0,0,0,1)),fieldBearing(p(0,0,-1,0)),fieldBearing(p(0,0,0,-1)),fieldBearing(p(0,0,0,0))]).toEqual([0,90,180,270,null]);
  expect(alongBearing(p(0,0,3,4),90)).toBeCloseTo(4);
  expect(alongBearing(p(0,0,3,4),180)).toBeCloseTo(-3);
  expect(alongBearing(p(0,0,3,4),fieldBearing(p(0,0,3,4))!)).toBeCloseTo(5);
 });
 it("maps geographic north and east into tangent vectors without reversing longitude",()=>{
  expect(tangentVector(0,0,1,0)).toEqual([-0,1,0]);
  expect(tangentVector(0,0,0,1)[2]).toBe(-1);
  const a=30*Math.PI/180,b=70*Math.PI/180;
  const v=tangentVector(30,70,3,4);
  const r=[Math.cos(a)*Math.cos(b),Math.sin(a),-Math.cos(a)*Math.sin(b)];
  expect(v.reduce((sum,x,i)=>sum+x*r[i]!,0)).toBeCloseTo(0,12);
  expect(Math.hypot(...v)).toBeCloseTo(5,12);
 });
 it("refuses to extrapolate across coverage gaps and handles antimeridian",()=>{
  const pts=[p(40,-100,3,4),p(41,-100,0,1)];
  expect(nearestField(pts,40.1,-100)?.point).toBe(pts[0]);
  expect(nearestField(pts,0,0)).toBeNull();
  expect(nearestField(pts,NaN,0)).toBeNull();
  expect(greatCircleKm({lat:0,lon:179.9},{lat:0,lon:-179.9})).toBeCloseTo(22.239,2);
 });
 it("decimates consistently and bounds glyph sizes",()=>{
  expect(vectorCells([p(40,-100,3,4),p(40.5,-100,5,0),p(42,-100,0,0)])).toHaveLength(1);
  expect(glyphLength(0)).toBe(0);
  expect(glyphLength(100)).toBeGreaterThan(glyphLength(10));
  expect(glyphLength(1e9)).toBeLessThanOrEqual(.045);
 });
});

it("reproduces signed projection from the captured NOAA sample at 37.5 N, 77.5 W",()=>{
 const map=parseEfield(fixture,"https://services.swpc.noaa.gov/json/lists/rgeojson/InterMagEarthScope/20261124T184830-16-Efield-empirical-EMTF-2024.07-0.5x0.5.json");
 const p=nearestField(map.points,37.5,-77.5)!.point;
 expect(p).toMatchObject({ex:-25.21,ey:46.17,quality:5});
 expect(alongBearing(p,90)).toBeCloseTo(46.17,6);
 expect(alongBearing(p,0)).toBeCloseTo(-25.21,6);
 expect(fieldBearing(p)).toBeCloseTo(118.635668,2);
});
