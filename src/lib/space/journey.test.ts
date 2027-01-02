import { describe, expect, it } from "vitest";
import { checkpointIndex, historicalCheckpoints, journeyMode, observationCheckpoints, readJourneySelection } from "./journey";
import { REPLAY_EVENTS } from "./replay";
import type { Passport } from "./event-passport";
const now=Date.UTC(2026,0,1,12);
const p: Passport={version:1,captured:now,sun:{t:now-120000,flux:0.00001},wind:{t:now-60000,v:500,n:5},kp:{t:now-3600000,kp:4},score:null,failed:[],step:1};
describe("Journey evidence",()=>{
 it("keeps old camera routes and unknown query values Earth by default",()=>{
  expect(["global","tail","earth","unknown",null].map(journeyMode)).toEqual(Array(5).fill("earth"));
  expect(journeyMode("journey")).toBe("journey");expect(journeyMode("sun")).toBe("sun");
 });
 it("validates and bounds shared checkpoints",()=>{
  expect(readJourneySelection(new URLSearchParams("journeyEvent=may-2024&journeyStage=3"))).toEqual({event:"may-2024",stage:3});
  expect(readJourneySelection(new URLSearchParams("journeyEvent=unknown&journeyStage=-1"))).toEqual({event:null,stage:0});
  expect(checkpointIndex(99,3)).toBe(2);expect(checkpointIndex(99,0)).toBe(0);
 });
 it("preserves distinct source clocks, not common travel",()=>{
  const rows=observationCheckpoints(p);
  expect(rows.map(r=>r.key)).toEqual(["kp","xray","wind","arrival"]);
  expect(rows.at(-1)?.at).toBe(p.wind!.t+3000000);
  expect(rows.at(-1)?.kind).toBe("Model estimate");
  expect(rows.find(r=>r.key==="xray")?.detail).toContain("not the solar launch");
 });
 it("never computes arrival for stale or failed L1",()=>{
  expect(observationCheckpoints({...p,failed:["wind"]}).map(r=>r.key)).not.toContain("arrival");
  expect(observationCheckpoints({...p,wind:{...p.wind!,t:now-11*60000}}).map(r=>r.key)).not.toContain("arrival");
  expect(observationCheckpoints({...p,wind:null,sun:null,kp:null})).toEqual([]);
  expect(observationCheckpoints(null)).toEqual([]);
 });
 it("retains date precision and source on historical replay",()=>{
  const e=REPLAY_EVENTS[0]!;
  expect(historicalCheckpoints(e).map(r=>[r.at,r.date,r.source])).toEqual(e.stages.map(s=>[null,s.at,s.source]));
 });
});
