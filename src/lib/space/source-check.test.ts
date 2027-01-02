import { describe, expect, it, vi } from "vitest";
import { ALERT_POLL_MS, ALERT_STALE_MS, readSource, sourceCheck } from "./source-check";
import { opsStatus, parseAlerts, selectAlertRevisions } from "./ops";
import { mergeAlertMonth, validateAlertMonth } from "./alert-revisions";
import { createHash } from "node:crypto";
import fixture from "./fixtures/alerts-2026-11-19.json";
const now=Date.UTC(2026,10,23,12);
const base={now,hasData:true,successfulAt:now-ALERT_POLL_MS,failed:false,pending:false,maxAgeMs:ALERT_STALE_MS};

describe("NOAA check receipt is not the source issuance",()=>{
 it("accepts unchanged old issue and a successfully checked empty list",()=>{
   const m=parseAlerts(fixture);
   expect(m[0]!.issuedAt).toBeLessThan(now-ALERT_STALE_MS);
   expect(sourceCheck(base).state).toBe("current");
   expect(opsStatus(m, now).warnings).toEqual([]);
   expect(parseAlerts([])).toEqual([]);
   expect(sourceCheck(base).lastSuccessAt).toBe(now-ALERT_POLL_MS);
 });
 it("distinguishes stale, failed, pending, future-clock, and current checks",()=>{
   expect(sourceCheck({...base,successfulAt:now-ALERT_STALE_MS}).state).toBe("current");
   expect(sourceCheck({...base,successfulAt:now-ALERT_STALE_MS-1}).state).toBe("stale");
   expect(sourceCheck({...base,failed:true,failedAt:now})).toEqual({state:"failed",lastSuccessAt:base.successfulAt,lastAttemptAt:now});
   expect(sourceCheck({...base,hasData:false,successfulAt:null,pending:true}).state).toBe("checking");
   expect(sourceCheck({...base,successfulAt:now+61_000}).state).toBe("unavailable");
   expect(sourceCheck({...base,hasData:false,successfulAt:null,failed:true,failedAt:now})).toEqual({state:"failed",lastSuccessAt:null,lastAttemptAt:now});
 });
 it("does not silently discard a partly malformed alerts payload",()=>{
   expect(()=>parseAlerts([...fixture,{foo:"missing"}])).toThrow(/incomplete/);
 });
 it("ignores cancellation issued later than the historical evaluation time",()=>{
   const m=parseAlerts(fixture); const t=Date.UTC(2026,10,19,2);
   const warning=m.find(x=>x.serial===5457)!;
   const cancellation={...warning,serial:5458,issuedAt:t+3600_000,cancels:warning.serial,extends:null,headline:"CANCEL WARNING: fixture"};
   expect(opsStatus([...m,cancellation],t).warnings.some(x=>x.serial===5457)).toBe(true);
   expect(opsStatus([...m,cancellation],t+3600_000).warnings.some(x=>x.serial===5457)).toBe(false);
 });
});

describe("bounded cancelable source reads",()=>{
 const hang=vi.fn((_url: unknown, init?: RequestInit)=>new Promise<Response>((_resolve,reject)=>{
   const sig=init?.signal; sig?.addEventListener("abort",()=>reject(sig.reason),{once:true});
 }));
 it("uses no-store and decodes valid empty data",async()=>{
   const req=vi.fn(async()=>new Response("[]"));
   expect(await readSource("https://example.invalid",r=>r.json(),undefined,1000,req as unknown as typeof fetch)).toEqual([]);
   expect(req).toHaveBeenCalledWith("https://example.invalid",expect.objectContaining({cache:"no-store"}));
 });
 it("propagates cancellation and never retries",async()=>{
   hang.mockClear();
   const ctl=new AbortController();
   const pending=readSource("https://example.invalid",r=>r.json(),ctl.signal,1000,hang as unknown as typeof fetch);
   const assertion=expect(pending).rejects.toMatchObject({name:"AbortError"});
   ctl.abort(); await assertion;
   expect(hang).toHaveBeenCalledTimes(1);
 });
 it("does not call fetch for pre-cancelled request",async()=>{
   const ctl=new AbortController();ctl.abort();
   hang.mockClear();
   await expect(readSource("https://example.invalid",r=>r.json(),ctl.signal,1000,hang as unknown as typeof fetch)).rejects.toMatchObject({name:"AbortError"});
   expect(hang).not.toHaveBeenCalled();
 });
 it("times out without publishing an empty result; HTTP errors remain errors",async()=>{
   vi.useFakeTimers();
   try{
    const pending=readSource("https://example.invalid",r=>r.json(),undefined,20,hang as unknown as typeof fetch);
    const assertion=expect(pending).rejects.toMatchObject({name:"TimeoutError"});
    await vi.advanceTimersByTimeAsync(20);await assertion;
   }finally{vi.useRealTimers();}
   const req=vi.fn(async()=>new Response("unavailable",{status:503}));
   await expect(readSource("https://example.invalid",r=>r.json(),undefined,1000,req as unknown as typeof fetch)).rejects.toThrow("HTTP 503");
 });
});

describe("NOAA serial revisions and legacy archive projection",()=>{
 const old=parseAlerts(fixture).find(m=>m.serial===5457)!;
 const newer={...old,issuedAt:old.issuedAt+60_000,text:old.text+" corrected"};
 const tied={...newer,text:newer.text+" competing text"};
 const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
 it("deduplicates identical rows and chooses newest serial in either input order",()=>{
  for(const input of [[old,newer,old],[newer,old,newer]]){
   const result=selectAlertRevisions(input);expect(result.messages).toEqual([newer]);expect(result.ambiguous).toEqual([]);
   const merged=mergeAlertMonth({}, {}, input,digest);
   expect(merged.projection[old.code+"#"+old.serial]?.message).toBe(newer.text);
   expect(Object.keys(merged.revisions)).toHaveLength(2);
  }
 });
 it("retains conflicting same-minute versions with order-independent projection, flags ambiguity",()=>{
  const a=mergeAlertMonth({}, {}, [old,newer,tied],digest), b=mergeAlertMonth({}, {}, [tied,newer,old],digest);
  expect(a).toEqual(b);expect(Object.keys(a.revisions)).toHaveLength(3);
  expect(selectAlertRevisions([old,tied,newer]).ambiguous).toEqual([old.code+"#"+old.serial]);
  expect(opsStatus([old,tied,newer],newer.issuedAt).ambiguous).toHaveLength(1);
 });
 it("retains prior observed versions and refuses corrupt previous month rather than overwriting",()=>{
  const a=mergeAlertMonth({}, {}, [old],digest);
  const b=mergeAlertMonth(a.projection,a.revisions,[newer],digest);
  expect(Object.keys(b.revisions)).toHaveLength(2);
  expect(()=>validateAlertMonth({bad:{message:"broken"}})).toThrow(/Corrupt/);
  expect(()=>mergeAlertMonth({}, {}, [newer,tied],()=>"collision")).toThrow(/digest collision/);
 });
 it("global serial selection spans months; monthly projections retain their dated versions",()=>{
  const nextMonth={...newer,issuedAt:Date.UTC(2026,11,1,0)};
  expect(selectAlertRevisions([old,nextMonth]).messages).toEqual([nextMonth]);
  const nov=mergeAlertMonth({}, {},[old],digest),dec=mergeAlertMonth({}, {},[nextMonth],digest);
  expect(Object.values(nov.projection)[0]?.issuedAt).toMatch(/2026-11/);
  expect(Object.values(dec.projection)[0]?.issuedAt).toMatch(/2026-12/);
 });
});
