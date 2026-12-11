import {useState} from "react";
import type {EMap} from "@/lib/space/geoelectric";
import {alongBearing,fieldBearing,nearestField} from "@/lib/space/geoelectric-vectors";
import {fmtUtcS} from "./ui";

const parse=(v:string)=>v.trim()===""?NaN:Number(v);
const fmt=(v:number|null|undefined)=>v==null?"—":v.toFixed(2)+" mV/km";
export default function VectorInspector({map}:{map:EMap}){
 const [lat,setLat]=useState("41.88"),[lon,setLon]=useState("-87.63"),[bearing,setBearing]=useState("90");
 const angle=parse(bearing);
 const hit=nearestField(map.points,parse(lat),parse(lon));
 const p=hit?.point;
 const direction=p?fieldBearing(p):null;
 const projected=p&&angle>=0&&angle<=360?alongBearing(p,angle):null;
 return <section className="ops-section" aria-label="Local geoelectric vector inspector">
  <h4>Local electric field · directional inspector</h4>
  <p className="forecast-source-line">EMTF model · {fmtUtcS(map.t)} · nearest published grid point, no interpolation</p>
  <div className="vector-inputs">
   <label>Latitude (°)<input type="number" step="any" min="-90" max="90" value={lat} onChange={e=>setLat(e.target.value)}/></label>
   <label>Longitude (° E)<input type="number" step="any" min="-180" max="180" value={lon} onChange={e=>setLon(e.target.value)}/></label>
   <label>Conductor bearing (° from N)<input type="number" min="0" max="360" step="any" value={bearing} onChange={e=>setBearing(e.target.value)}/></label>
  </div>
  {!p||!hit?<p role="status" className="forecast-empty">No published grid point within 40 km; outside validated local coverage or invalid coordinates.</p>:<>
   <p>Grid point {p.lat.toFixed(2)}°, {p.lon.toFixed(2)}° E · {hit.distanceKm.toFixed(1)} km from query · nearest magnetometer {p.distKm===null?"unknown":p.distKm.toFixed(0)+" km"} · source quality flag {p.quality??"unknown"}</p>
   <div className="vector-readout">
    <svg viewBox="0 0 160 160" role="img" aria-label={direction===null?"Zero field; no direction":"Field bearing "+direction.toFixed(1)+" degrees clockwise from true north"}>
     <circle cx="80" cy="80" r="57" fill="none" stroke="#607d8b"/>
     <path d="M80 23V137M23 80H137" stroke="#607d8b" strokeDasharray="3 4"/>
     {[[80,14,"N"],[151,84,"E"],[80,154,"S"],[9,84,"W"]].map(([x,y,l])=><text key={l} x={x} y={y} fill="currentColor" fontSize="11" textAnchor="middle">{l}</text>)}
     {Number.isFinite(angle)&&angle>=0&&angle<=360&&<g transform={`rotate(${angle} 80 80)`}><path d="M80 26V134" stroke="#ffb347" strokeWidth="2" strokeDasharray="4 3"/></g>}
     {direction!==null&&<g transform={`rotate(${direction} 80 80)`}><path d="M80 80V30M72 42L80 30L88 42" fill="none" stroke="#5ff2e0" strokeWidth="3" strokeLinecap="round"/></g>}
    </svg>
    <div className="forecast-overview">
     <div><span>Northward Ex</span><strong>{fmt(p.ex)}</strong></div>
     <div><span>Eastward Ey</span><strong>{fmt(p.ey)}</strong></div>
     <div><span>Magnitude</span><strong>{fmt(p.mag)}</strong><small>{direction===null?"No direction at zero field":direction.toFixed(1)+"° true bearing"}</small></div>
     <div><span>Signed field along bearing</span><strong>{fmt(projected)}</strong><small>{projected===null?"Enter a bearing from 0 to 360°":"Dot product, not an induced-current estimate"}</small></div>
    </div>
   </div>
  </>}
  <p className="caveat">Arrow points along the modeled horizontal field; dashed line is your chosen conductor orientation. Compass arrows show direction only. The signed projection is local, not a line integral, grid voltage, current, or outage prediction. Magnetometer distance is context, not a confidence interval.</p>
 </section>;
}
