/** Historical alert revisions: preserve old monthly projection schema and append
 * separately observed exact text revisions. No backfill of unseen historical variants.
 */
import type {SwpcMessage} from "./ops";
export interface AlertRecord {issuedAt:string;productId:string;message:string}
export type AlertMonth=Record<string,AlertRecord>;
export function validateAlertMonth(raw:unknown):AlertMonth{
 if(raw===null||typeof raw!=="object"||Array.isArray(raw))throw new Error("Corrupt alert month: expected object");
 for(const [key,value] of Object.entries(raw)){
  const r=value as Partial<AlertRecord>|null;
  if(!r||typeof r.issuedAt!=="string"||!Number.isFinite(Date.parse(r.issuedAt))||typeof r.productId!=="string"||typeof r.message!=="string")
   throw new Error("Corrupt alert month record: "+key);
 }
 return raw as AlertMonth;
}
const textKey=(r:AlertRecord)=>JSON.stringify([r.productId,r.message]);
export function mergeAlertMonth(previous:AlertMonth,revisions:AlertMonth,incoming:SwpcMessage[],digest:(s:string)=>string){
 const projection={...validateAlertMonth(previous)},exact={...validateAlertMonth(revisions)};
 for(const m of incoming){
  const issuedAt=new Date(m.issuedAt).toISOString();
  const record={issuedAt,productId:m.productId,message:m.text};
  const key=m.serial===null?`${m.code}#?@${issuedAt}`:`${m.code}#${m.serial}`;
  const revisionKey=`${key}@${issuedAt}#${digest(textKey(record))}`;
  if(exact[revisionKey]&&JSON.stringify(exact[revisionKey])!==JSON.stringify(record))throw new Error("Alert revision digest collision");
  exact[revisionKey]=record;
  const old=projection[key];
  // Same issue minute: deterministic text tie-break in legacy projection only.
  // All versions remain separately present; dashboard refuses ambiguous current status.
  if(!old||Date.parse(issuedAt)>Date.parse(old.issuedAt)||(issuedAt===old.issuedAt&&textKey(record)<textKey(old)))projection[key]=record;
 }
 const sorted=(m:AlertMonth)=>Object.fromEntries(Object.entries(m).sort(([a],[b])=>a<b?-1:a>b?1:0));
 return {projection:sorted(projection),revisions:sorted(exact)};
}
