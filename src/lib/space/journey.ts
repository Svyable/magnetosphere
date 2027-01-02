import { arrival, status, type Passport } from "./event-passport";
import { eventById, type ReplayEvent } from "./replay";
import { XRAY_URL } from "./xray";
import type { PlanetId } from "./solar-system";
import { PLANETS, validPlanetDate } from "./solar-system";
import {GEOS_ARCHIVE,geosLayer,type GeosLayer} from "./geos-atmosphere";
import { flybyId, type FlybyId } from "./planetary-flyby";

export type JourneyMode = "earth" | "journey" | "sun" | "solar-system";
export type JourneySelection = { event: string | null; stage: number; planet?: PlanetId; planetDate?: string; flyby?:FlybyId; flybySample?:number; atmosphere?:GeosLayer; geosFrame?:number };
export type JourneyCheckpoint = { key: string; label: string; phase: "sun" | "transit" | "earth"; at: number | null; date: string | null; detail: string; kind: string; source: string };

export function journeyMode(value: string | null): JourneyMode {
  return value === "journey" || value === "sun" || value === "solar-system" ? value : "earth";
}

export function readJourneySelection(q: URLSearchParams): JourneySelection {
  const id = q.get("journeyEvent");
  const raw = q.get("journeyStage");
  const n = raw !== null && /^\d{1,3}$/.test(raw) ? Number(raw) : 0;
  const planet=PLANETS.find(p=>p.id.toLowerCase()===q.get("planet")?.toLowerCase())?.id;
  const date=validPlanetDate(q.get("planetDate"));
  const flyby=(!planet||planet==="Jupiter")?flybyId(q.get("flyby")):undefined;
  const sample=q.get("flybySample");
  const index=flyby&&sample&&/^\d{1,3}$/.test(sample)?Number(sample):undefined;
  const atmosphere=q.get("geosArchive")===null||q.get("geosArchive")===GEOS_ARCHIVE?geosLayer(q.get("geos")):undefined;
  const gs=q.get("geosFrame");
  const gi=atmosphere&&gs&&/^\d{1,3}$/.test(gs)?Number(gs):undefined;
  return { event: id && eventById(id) ? id : null, stage: n, ...(planet?{planet}:{}), ...(date?{planetDate:date}:{}), ...(flyby?{flyby}:{}), ...(index!==undefined?{flybySample:index}:{}), ...(atmosphere?{atmosphere}:{}), ...(gi!==undefined?{geosFrame:gi}:{}) };
}

/** Keep the immutable archive version and chosen model frame independent of the journey clock. */
export function writeGeosSelection(q:URLSearchParams,s:JourneySelection){
 if(s.atmosphere){q.set("geos",s.atmosphere);q.set("geosArchive",GEOS_ARCHIVE);if(s.geosFrame!==undefined)q.set("geosFrame",String(s.geosFrame));else q.delete("geosFrame");}
 else{q.delete("geos");q.delete("geosArchive");q.delete("geosFrame");}
}
/** Source observation times are not an identified common event or transit. */
export function observationCheckpoints(p: Passport | null): JourneyCheckpoint[] {
  if (!p) return [];
  const rows: JourneyCheckpoint[] = [];
  if (p.sun) rows.push({key:"xray",label:"GOES X-rays",phase:"sun",at:p.sun.t,date:null,kind:"Measured at GOES · "+status(p,"sun"),detail:p.sun.flux.toExponential(2)+" W/m² · 0.1–0.8 nm. This is a near-Earth measurement, not the solar launch time.",source:XRAY_URL});
  if (p.wind) rows.push({key:"wind",label:"Upstream plasma",phase:"transit",at:p.wind.t,date:null,kind:"Measured at L1 · "+status(p,"wind"),detail:p.wind.v+" km/s · "+p.wind.n+" protons/cm³. Not a detected solar energetic-particle event.",source:"https://www.swpc.noaa.gov/products/real-time-solar-wind"});
  const eta = arrival(p);
  if (eta !== null && p.wind) rows.push({key:"arrival",label:"Nominal L1 → Earth",phase:"earth",at:eta,date:null,kind:"Model estimate",detail:Math.round((eta-p.wind.t)/60000)+" min from the L1 reading, fixed distance and constant speed. Not an observed arrival or flare/CME association.",source:"https://www.swpc.noaa.gov/products/real-time-solar-wind"});
  if (p.kp) rows.push({key:"kp",label:"Planetary Kp",phase:"earth",at:p.kp.t,date:null,kind:"Observed index · "+status(p,"kp"),detail:"Kp "+p.kp.kp+" · three-hour planetary index. Not an instantaneous local impact or observed CME arrival.",source:"https://www.swpc.noaa.gov/products/planetary-k-index"});
  return rows.sort((a,b)=>a.at!-b.at! || a.key.localeCompare(b.key));
}

/** Preserve day precision. No fabricated sub-day event timestamps. */
export function historicalCheckpoints(e: ReplayEvent): JourneyCheckpoint[] {
  return e.stages.map((s,i)=>({key:String(i),label:s.title,phase:s.phase==="solar"?"sun":s.phase==="transit"?"transit":"earth",at:null,date:s.at,detail:s.detail,kind:"Curated historical milestone · UTC date",source:s.source}));
}
export function checkpointIndex(stage: number, length: number): number {
  return Math.max(0,Math.min(length-1,Number.isSafeInteger(stage)?stage:0));
}
