import {useMemo,useState} from "react";
import {GLOTEC_INFO,TEC_WIDTH,TEC_HEIGHT,sampleTec,tecRgb,gpsL1VerticalDelay,tecSummary,type TecGrid} from "@/lib/space/glotec";
import {fmtUtcS} from "./ui";
export function TecLegend(){
 return <div className="tec-legend" aria-label="Fixed TEC scale in TECU">
  {[0,25,50,75,100].map(v=><span key={v}><i style={{background:"rgb("+tecRgb(v).join(",")+")"}}/>{v===100?"100+":v}</span>)} <span>TECU</span>
 </div>;
}
export default function TecInspector({grid,failed,target,onTarget}:{grid:TecGrid|null;failed:boolean;target:{lat:number;lon:number};onTarget:(target:{lat:number;lon:number})=>void}){
 const [lat,setLat]=useState(String(target.lat.toFixed(3))),[lon,setLon]=useState(String(target.lon.toFixed(3)));
 const a=lat.trim()===""?NaN:Number(lat),b=lon.trim()===""?NaN:Number(lon);
 const cell=grid?sampleTec(grid,a,b):null;
 const summary=useMemo(()=>grid?tecSummary(grid):null,[grid]);
 const finite=Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180;
 return <section className="ops-section" aria-label="NOAA numerical TEC model">
  <p className="forecast-explain">GloTEC models the vertically integrated electron column, not a three-dimensional density shell. Source cells are 5° longitude × 2.5° latitude. The globe shows the source cells without smoothing.</p>
  <p role="status">{grid?"Model time "+fmtUtcS(grid.t)+" · "+grid.count.toLocaleString()+" / "+(TEC_WIDTH*TEC_HEIGHT).toLocaleString()+" valid TEC cells"+(failed?" · refresh failed":""):"No current validated numerical model"+(failed?" · source request failed":"")}</p>
  <TecLegend/>
  {summary&&<div className="forecast-overview">
    <div><span>Area-weighted mean TEC</span><strong>{summary.areaMean===null?"—":summary.areaMean.toFixed(2)+" TECU"}</strong><small>Valid model area only</small></div>
    <div><span>Valid numerical area</span><strong>{(summary.areaCoverage*100).toFixed(2)}%</strong><small>Not observation coverage</small></div>
    <div><span>Highest valid cell</span><strong>{summary.max?summary.max.tec.toFixed(2)+" TECU":"—"}</strong><small>{summary.max?summary.max.lat.toFixed(2)+"°, "+summary.max.lon.toFixed(2)+"° E":"No valid cell"}</small></div>
  </div>}
  <div className="vector-inputs">
   <label>TEC latitude (°)<input type="number" min="-90" max="90" step="any" value={lat} onChange={e=>setLat(e.target.value)}/></label>
   <label>TEC longitude (° E)<input type="number" min="-180" max="180" step="any" value={lon} onChange={e=>setLon(e.target.value)}/></label>
  </div>
  <button type="button" className="btn" disabled={!finite} onClick={()=>onTarget({lat:a,lon:b})}>Save inspection coordinates</button>
  {!cell?<p className="forecast-empty">No validated cell at the selected coordinates.</p>:<>
   <p>Source cell center {cell.lat.toFixed(2)}°, {cell.lon.toFixed(2)}° E · raw quality flag {cell.quality??"unknown"} (not interpreted)</p>
   <div className="forecast-overview">
    <div><span>Vertical TEC</span><strong>{cell.tec.toFixed(2)} TECU</strong><small>10¹⁶ electrons per m² per TECU</small></div>
    <div><span>GPS L1 vertical group delay</span><strong>{gpsL1VerticalDelay(cell.tec).toFixed(2)} m</strong><small>First-order ionospheric range delay at 1575.42 MHz, not position error</small></div>
    <div><span>F2 peak altitude</span><strong>{cell.hmF2===null?"—":cell.hmF2.toFixed(1)+" km"}</strong></div>
    <div><span>Peak electron density</span><strong>{cell.nmF2===null?"—":cell.nmF2.toExponential(3)+" el/m³"}</strong></div>
   </div>
  </>}
  <p className="caveat">These values come from an assimilative model. No observation coverage, quality confidence, actual receiver position error or outage is inferred from the numerical values. A vertical path is not a slant radio link. The independent model clock is not the solar-wind clock.</p>
  <a href={GLOTEC_INFO} target="_blank" rel="noreferrer">NOAA SWPC GloTEC product and method ↗</a>
 </section>;
}
