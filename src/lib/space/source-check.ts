/** Browser receipt age is retrieval, never observation or issuance. */
export type CheckState = "checking" | "current" | "stale" | "failed" | "unavailable";
export interface SourceCheck { state: CheckState; lastSuccessAt: number | null; lastAttemptAt: number | null }
export const ALERT_POLL_MS = 60_000;
export const ALERT_STALE_MS = 3 * ALERT_POLL_MS;
const validStamp = (stamp: number | null | undefined, now: number) =>
  typeof stamp === "number" && Number.isFinite(stamp) && stamp > 0 && stamp <= now + 60_000 ? stamp : null;
export function sourceCheck(input: {
 now: number; hasData: boolean; successfulAt: number | null; failedAt?: number | null;
 failed: boolean; pending: boolean; maxAgeMs: number;
}): SourceCheck {
 const {now,hasData,successfulAt,failedAt,failed,pending,maxAgeMs}=input;
 const lastSuccessAt=Number.isFinite(now)&&hasData?validStamp(successfulAt,now):null;
 const lastFailure=Number.isFinite(now)?validStamp(failedAt,now):null;
 const lastAttemptAt=lastFailure!==null&&(lastSuccessAt===null||lastFailure>lastSuccessAt)?lastFailure:lastSuccessAt;
 if(failed)return {state:"failed",lastSuccessAt,lastAttemptAt};
 if(lastSuccessAt===null||!Number.isFinite(maxAgeMs)||maxAgeMs<0)
  return {state:pending&&!hasData?"checking":"unavailable",lastSuccessAt,lastAttemptAt};
 return {state:now-lastSuccessAt>maxAgeMs?"stale":"current",lastSuccessAt,lastAttemptAt};
}
/** One bounded GET, including decode, respecting caller cancellation. */
export async function readSource<T>(url:string,decode:(r:Response)=>Promise<T>,
 signal?:AbortSignal,timeoutMs=20_000,request:typeof fetch=fetch):Promise<T>{
 const ctl=new AbortController();
 const abort=()=>ctl.abort(signal?.reason);
 if(signal?.aborted)abort();else signal?.addEventListener("abort",abort,{once:true});
 const timer=setTimeout(()=>ctl.abort(new DOMException("Source request timed out","TimeoutError")),timeoutMs);
 try{
  if(ctl.signal.aborted)throw ctl.signal.reason;
  const r=await request(url,{signal:ctl.signal,cache:"no-store"});
  if(!r.ok)throw new Error(`HTTP ${r.status}`);
  const value=await decode(r);
  if(ctl.signal.aborted)throw ctl.signal.reason;
  return value;
 }finally{clearTimeout(timer);signal?.removeEventListener("abort",abort);}
}
