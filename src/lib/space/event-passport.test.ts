import { expect, it } from "vitest";
import { arrival, decodePassport, encodePassport, passport, status } from "./event-passport";
const t = Date.UTC(2027,0,1);
const p = passport.parse({version:1,captured:t,step:1,sun:null,wind:{t,v:500,n:5},kp:{t,kp:0},score:null,failed:[]});
it("replays the frozen sample across midnight and preserves zero Kp",()=>{
  const replay=decodePassport(encodePassport({...p,wind:{t:t-600000,v:500,n:5}}))!;
  expect(arrival(replay)).toBe(t+40*60000);
  expect(replay.kp?.kp).toBe(0);
  expect(status(replay,"sun")).toBe("Unavailable");
});
it("withholds timing for stale, failed, future or missing wind",()=>{
  for(const q of [{captured:t+600001},{captured:t-1},{wind:null}]) expect(arrival({...p,...q})).toBeNull();
  expect(arrival({...p,failed:["wind"]})).toBeNull();
});
it("rejects malformed links and impossible scores",()=>{
  for(const token of ["!", "A".repeat(2049),btoa(JSON.stringify({...p,version:2})),btoa(JSON.stringify({...p,wind:{t,v:0,n:5}})),
    btoa(JSON.stringify({...p,score:{latestCaptureAt:t,updatedAt:t,pairedPeriods:2,observedStormPeriods:1,missedStorms:2,falseAlarms:0,maeKp:1}}))])
    expect(decodePassport(token)).toBeNull();
});
