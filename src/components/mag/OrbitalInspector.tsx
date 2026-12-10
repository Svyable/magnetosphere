import {GOES_MAG_URLS,type SatStatus} from "@/lib/space/goes-mag";
import {fmtUtcS} from "./ui";

const QUALITY:Record<SatStatus["quality"],string> = {
 current:"Current accepted sample",missing:"No sample",stale:"Stale sample",future:"Future timestamp / clock mismatch",arcjet:"Arcjet flag — sample excluded",conflicting:"Conflicting duplicate samples",
};
const STATES:Record<SatStatus["state"],string> = {
 inside:"Positive dayside Hp; not a global boundary measurement",
 "near-boundary":"Dayside Hp near zero; not a confirmed crossing",
 "possible-crossing":"Recent possible dayside crossing",
 nightside:"Nightside: not a boundary test",
 "no-data":"No usable current classification",
};
export default function OrbitalInspector({statuses,selected,onSelect,failed,partial}:{statuses:SatStatus[];selected:number;onSelect:(sat:number)=>void;failed:boolean;partial:boolean}){
 const s=statuses.find(s=>s.sat===selected);
 const reading=s?.quality==="current"?s.latest:null;
 const fields=[["Hp",reading?.hp],["He",reading?.he],["Hn",reading?.hn],["Total field",reading?.total]] as const;
 return <section aria-label="GOES magnetic field instrument details">
  <p className="forecast-explain">Inspect the local magnetic field at NOAA's published geostationary longitude. Slot markers are reference positions, not precise tracked spacecraft ephemerides.</p>
  <div className="seg" role="group" aria-label="Select orbital instrument">
   {[19,18].map(sat=><button key={sat} type="button" aria-pressed={selected===sat} onClick={()=>onSelect(sat)}>GOES-{sat}</button>)}
  </div>
  <h3>GOES-{selected} magnetometer</h3>
  <p role="status">{failed?"Refresh failed · ":partial?"One feed unavailable · ":""}{s?QUALITY[s.quality]:"No published slot or instrument data available"}</p>
  <p>{s?STATES[s.state]:"No classification; not an all-clear."}</p>
  <p className="forecast-source-line">Latest source sample: {fmtUtcS(s?.latest?.t)} · NOAA slot {s?s.lonWest.toFixed(1)+"° W":"—"}</p>
  <div className="forecast-overview">{fields.map(([label,value])=><div key={label}><span>{label}</span><strong>{value!=null?value.toFixed(1)+" nT":"—"}</strong><small>NOAA local magnetometer component</small></div>)}</div>
  <p className="caveat">Components are in NOAA's instrument coordinate convention; they are not a reconstructed global field vector. Invalid, missing, stale or contaminated readings are not displayed as current. The possible-crossing heuristic requires distinct consecutive dayside samples, not a confirmed magnetopause encounter.</p>
  <a href={GOES_MAG_URLS.info} target="_blank" rel="noreferrer">NOAA magnetometer product and coordinate definitions ↗</a>
 </section>;
}
