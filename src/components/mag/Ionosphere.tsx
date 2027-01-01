import {useEffect,useState} from "react";
import {IONO_MAPS,IONO_REFRESH_MS,IONO_TIMEOUT_MS,ionoMap,ionoRequestUrl,settleImage,type IonoMap,type IonoMapId,type ImageState} from "@/lib/space/ionosphere";
import {fmtUtc} from "./ui";
import RfReceiverContext from "./RfReceiverContext";

export function ProductImage({map,generation}:{map:IonoMap;generation:number}){
 const [state,setState]=useState<ImageState>("loading");
 const [received,setReceived]=useState<number|null>(null);
 useEffect(()=>{
  const timeout=window.setTimeout(()=>setState(s=>settleImage(s,"unavailable")),IONO_TIMEOUT_MS);
  return ()=>window.clearTimeout(timeout);
 },[]);
 return <figure className="iono-product">
  {state==="loading"&&<p role="status">Requesting NOAA map…</p>}
  {state==="unavailable"?<p role="status">NOAA map unavailable · not an all-clear</p>:
   <img src={ionoRequestUrl(map,generation)} alt={map.title+" · NOAA SWPC model map with printed legend and UTC product time"} referrerPolicy="no-referrer"
    style={{display:state==="loaded"?"block":"none",width:"100%",height:"auto"}}
    onLoad={()=>{setReceived(Date.now());setState(s=>settleImage(s,"loaded"));}}
    onError={()=>setState(s=>settleImage(s,"unavailable"))}/>}
  <figcaption>{state==="loaded"?"Image received "+fmtUtc(received)+" · product age not independently verified. Read UTC printed on map.":"Source product time unavailable."}</figcaption>
 </figure>;
}

/** Only mounted for the selected panel/OBS mission. A new request replaces the old
 * image; timeouts and failures never leave an unlabeled previous image visible. */
export default function Ionosphere({fixedMap}:{fixedMap?:IonoMapId}){
 const [selected,setSelected]=useState<IonoMapId>(fixedMap??"tec");
 const [generation,setGeneration]=useState(()=>Date.now());
 const map=ionoMap(fixedMap??selected);
 useEffect(()=>{
  const id=window.setInterval(()=>{if(!document.hidden)setGeneration(v=>Math.max(v+1,Date.now()));},IONO_REFRESH_MS);
  return ()=>window.clearInterval(id);
 },[]);
 return <section className="iono-panel" aria-label="Ionosphere and radio propagation products">
  {!fixedMap&&<div className="seg" role="group" aria-label="NOAA ionosphere maps" style={{flexWrap:"wrap"}}>
   {IONO_MAPS.map(m=><button key={m.id} type="button" aria-pressed={map.id===m.id} onClick={()=>setSelected(m.id)}>{m.title}</button>)}
  </div>}
  <h3>{map.title}</h3>
  <ProductImage key={map.id+":"+generation} map={map} generation={generation}/>
  <p className="iono-explanation">{map.note}</p>
  <div className="iono-source"><a href={map.source} target="_blank" rel="noreferrer">NOAA SWPC product &amp; method</a>{!fixedMap&&<button type="button" className="btn" onClick={()=>setGeneration(v=>Math.max(v+1,Date.now()))}>Retry / refresh map</button>}</div>
  {!fixedMap&&<RfReceiverContext/>}
  {!fixedMap&&<p className="caveat">Maps use independent model clocks. Images are shown intact, not projected onto the 3D globe. Browser image receipt is not proof of freshness; inspect the printed UTC and coverage. No outage or link-performance diagnosis.</p>}
 </section>;
}
