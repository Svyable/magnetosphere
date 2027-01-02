import { describe,it,expect } from "vitest";
import { PLANETS,PLANET_MAPS,planetId,planetEpoch,planetPositions } from "./solar-system";
import { journeyMode,readJourneySelection } from "./journey";
describe("planetary atlas",()=>{
 it("keeps Earth the default and parses only known planet IDs",()=>{
  expect(journeyMode(null)).toBe("earth");expect(journeyMode("bogus")).toBe("earth");
  expect(journeyMode("solar-system")).toBe("solar-system");expect(planetId("mars")).toBe("Mars");
  expect(planetId("bogus")).toBe("Jupiter");
  expect(readJourneySelection(new URLSearchParams("planet=mars&planetDate=2024-05-10"))).toEqual({event:null,stage:0,planet:"Mars",planetDate:"2024-05-10"});
  expect(readJourneySelection(new URLSearchParams("planet=bad&planetDate=bad"))).toEqual({event:null,stage:0});
  expect(readJourneySelection(new URLSearchParams("planetDate=2023-02-29"))).toEqual({event:null,stage:0});
 });
 it("rejects invalid dates rather than silently rolling into a different month",()=>{
  const fallback=Date.UTC(2024,0,1,12);
  expect(planetEpoch("2024-02-29",fallback)).toBe(Date.UTC(2024,1,29));
  for(const s of ["2023-02-29","2024-13-01","1899-01-01","2101-01-01","garbage",""])expect(planetEpoch(s,fallback)).toBe(Date.UTC(2024,0,1));
 });
 it("computes eight finite model positions with sensible distances, not Earth feed values",()=>{
  const p=planetPositions(Date.UTC(2024,4,10)),q=planetPositions(Date.UTC(2025,4,10));
  expect(new Set(p.map(x=>x.id)).size).toBe(8);
  expect(p.map(x=>x.id)).toEqual(PLANETS.map(x=>x.id));
  expect(q.map(x=>x.id)).toEqual(PLANETS.map(x=>x.id));
  for(const [i,position] of p.entries()){
   const next=q[i];
   if(!next)throw new Error("Missing paired model position: "+position.id);
   expect(next.id).toBe(position.id);
   expect(position.au).toBeGreaterThan(0);
   expect(position.x).toBeGreaterThan(0);expect(position.x).toBeLessThan(320);
   expect(position.y).toBeGreaterThan(0);expect(position.y).toBeLessThan(320);
   expect(position.longitude).not.toBe(next.longitude);
  }
  expect(p.find(x=>x.id==="Earth")!.au).toBeGreaterThan(.98);expect(p.find(x=>x.id==="Earth")!.au).toBeLessThan(1.02);
  expect(p.find(x=>x.id==="Jupiter")!.au).toBeGreaterThan(4.9);expect(p.find(x=>x.id==="Jupiter")!.au).toBeLessThan(5.5);
  expect(()=>planetPositions(NaN)).toThrow();
 });
 it("keeps source type, date and authority separate",()=>{
  expect(PLANET_MAPS.Jupiter.id).toBe("PIA25035");expect(PLANET_MAPS.Mars.id).toBe("PIA02819");
  expect(PLANET_MAPS.Jupiter.kind).toMatch(/Model/);expect(PLANET_MAPS.Mars.kind).toMatch(/Historical/);
  for(const p of PLANETS)for(const link of [p.source,p.archive])expect(new URL(link).protocol).toBe("https:");
 });
});
