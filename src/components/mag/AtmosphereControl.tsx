import {useEffect,useState} from "react";
import {GEOS_LAYERS,GEOS_INFO,GEOS_DATA,GEOS_INSPIRATION,GEOS_W,GEOS_H,geosColor,geosFrameIndex,geosLayer,geosPeriod,geosAge,geosSample,loadGeos,retryGeos,type GeosLayer,type GeosFrame,type GeosDataset} from "@/lib/space/geos-atmosphere";
import type {JourneySelection} from "@/lib/space/journey";
import "./geos-atmosphere.css";
export function useAtmosphere(layer:GeosLayer|undefined,index:number|undefined){
 const [data,setData]=useState<GeosDataset|null>(null),[failed,setFailed]=useState<GeosLayer|null>(null),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;setFailed(null);if(!layer)return()=>{active=false};
  loadGeos(layer).then(d=>{if(active)setData(d)}).catch(()=>{if(active)setFailed(layer)});
  return()=>{active=false};
 },[layer,attempt]);
 const current=layer&&data?.layer===layer?data:null;
 const frame=current?.frames[geosFrameIndex(index,current.frames.length)]??null;
 return {data:current,frame,error:!!layer&&failed===layer,loading:!!layer&&!current&&failed!==layer,retry:()=>{if(layer){retryGeos(layer);setData(null);setFailed(null);setAttempt(v=>v+1)}}};
}
type AtmosphereState=ReturnType<typeof useAtmosphere>;
type Props={selection:JourneySelection;onSelection:(s:JourneySelection)=>void;state:AtmosphereState;blocked?:string|null;reduced:boolean;target?:{lat:number;lon:number}|null};
export function AtmosphereControl({selection,onSelection,state,blocked,reduced,target}:Props){
 const [playing,setPlaying]=useState(false),[osReduced,setOsReduced]=useState(false);
 const layer=selection.atmosphere,frame=state.frame,data=state.data,index=data?geosFrameIndex(selection.geosFrame,data.frames.length):0;
 useEffect(()=>{const m=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setOsReduced(m.matches);update();m.addEventListener("change",update);return()=>m.removeEventListener("change",update)},[]);
 useEffect(()=>{if(!playing||reduced||osReduced||blocked||!data||index>=data.frames.length-1){if(playing)setPlaying(false);return}
  const t=window.setTimeout(()=>onSelection({...selection,geosFrame:index+1}),1200);return()=>window.clearTimeout(t)
 },[playing,reduced,osReduced,blocked,data,index,selection,onSelection]);
 function choose(value:string){setPlaying(false);const next={...selection};delete next.atmosphere;delete next.geosFrame;const l=geosLayer(value);onSelection(l?{...next,atmosphere:l,geosFrame:2}:next)}
 const v=frame&&target?geosSample(frame,target.lat,target.lon):null;
 return <section className="geos-control" aria-label="GEOS Earth atmosphere model">
  <header><small>EARTH ATMOSPHERE · NASA MODEL</small><h3>Atmosphere</h3></header>
  <label className="geos-select">Model layer <select aria-label="Atmosphere model layer" value={layer??"off"} onChange={e=>choose(e.target.value)}><option value="off">Off · quiet globe</option>{Object.entries(GEOS_LAYERS).map(([k,x])=><option key={k} value={k}>{x.name}</option>)}</select></label>
  {layer&&<><p className="geos-model-label">NASA GEOS-FP assimilation model, not a measurement or live forecast. Column optical depth is not ground-level air quality.</p>
  {blocked&&<p role="status">{blocked}</p>}{state.loading&&<p role="status">Verifying archived model field…</p>}{state.error&&<div role="alert"><p>GEOS archive unavailable or failed validation. No atmospheric field displayed.</p><button type="button" onClick={state.retry}>Retry GEOS archive</button></div>}
  {frame&&data&&<><div className="geos-time"><small>{geosAge(frame.centerUtc,Date.now())} · three-hour mean</small><strong>{geosPeriod(frame.centerUtc)}</strong><span>Source field midpoint {frame.centerUtc.replace("T"," ").replace("Z"," UTC")}</span></div>
  <div className="geos-legend"><span className="geos-ramp" style={{background:`linear-gradient(to right,${GEOS_LAYERS[layer].colors.join(",")})`}}/><div><span>0</span><span>{GEOS_LAYERS[layer].max}+</span></div><small>Fixed square-root scale · optical depth, dimensionless · ≥max saturates; missing nodes transparent</small></div>
  <label className="geos-slider"><span>Archived model step {index+1}/{data.frames.length}</span><input aria-label="Atmosphere model frame" type="range" min={0} max={data.frames.length-1} value={index} onChange={e=>{setPlaying(false);onSelection({...selection,geosFrame:Number(e.target.value)})}}/></label>
  <div className="geos-buttons"><button type="button" disabled={index===0} onClick={()=>{setPlaying(false);onSelection({...selection,geosFrame:index-1})}} aria-label="Previous atmosphere frame">←</button><button type="button" disabled={index===data.frames.length-1||reduced||osReduced||!!blocked} onClick={()=>setPlaying(v=>!v)}>{playing?"Pause":"Play model steps"}</button><button type="button" disabled={index===data.frames.length-1} onClick={()=>{setPlaying(false);onSelection({...selection,geosFrame:index+1})}} aria-label="Next atmosphere frame">→</button></div>
  <p>Step playback only; no time interpolation. {GEOS_LAYERS[layer].detail} Valid nodes {frame.valid.toLocaleString("en-US")}/{(GEOS_W*GEOS_H).toLocaleString("en-US")}; sampled min {frame.min.toPrecision(3)}, max {frame.max.toPrecision(4)}.</p>
  {target&&<p>Nearest model node to {target.lat.toFixed(2)}°, {target.lon.toFixed(2)}°: {v===null?"Unavailable":v.toPrecision(4)} (not a local measurement).</p>}
  <details><summary>Atmosphere source receipt</summary><p>{data.layer.toUpperCase()} · {GEOS_LAYERS[layer].variable} · assimilation tavg3_2d_aer_Nx · source indices {data.sourceIndices.join("–")} · 144×91 sampled nodes, 2.5° longitude × 2° latitude. Archive retrieval started {data.retrievedUtc}.</p><p className="geos-hash">ASCII source SHA-256 {data.sourceSha256}</p><a href={data.source} target="_blank" rel="noreferrer">Original constrained NASA query ↗</a></details></>}
  <p className="geos-credit">GEOS-FP data: NASA Goddard GMAO / NCCS. <a href={GEOS_INFO} target="_blank" rel="noreferrer">Model source</a> · <a href={GEOS_DATA} target="_blank" rel="noreferrer">Research limits</a>. Inspired by <a href={GEOS_INSPIRATION} target="_blank" rel="noreferrer">Brian Busch's Goddard GEOS Backgrounds</a> and Matt Mullin's sea-salt globe.</p></>}
 </section>
}
/** Fixed Greenwich-centered orthographic illustration using our existing Earth source texture and
 * geographic model lookup, never put aerosol colors on the Sun. */
export function AtmosphereDisc({frame}:{frame:GeosFrame|null}){
 const [href,setHref]=useState("");
 useEffect(()=>{let active=true;setHref("");if(!frame)return()=>{active=false};
  const picture=new Image();picture.onload=()=>{if(!active)return;try{
   const map=document.createElement("canvas");map.width=picture.naturalWidth;map.height=picture.naturalHeight;const ctx=map.getContext("2d");if(!ctx)return;ctx.drawImage(picture,0,0);const source=ctx.getImageData(0,0,map.width,map.height).data;
   const canvas=document.createElement("canvas");canvas.width=canvas.height=192;const c=canvas.getContext("2d");if(!c)return;const img=c.createImageData(192,192);
   for(let y=0;y<192;y++)for(let x=0;x<192;x++){const a=(x+.5-96)/96,b=(96-y-.5)/96,r=a*a+b*b;if(r>1)continue;const z=Math.sqrt(1-r),lat=Math.asin(b)*180/Math.PI,lon=Math.atan2(a,z)*180/Math.PI;
    const tx=Math.min(map.width-1,Math.floor((lon+180)/360*map.width)),ty=Math.min(map.height-1,Math.max(0,Math.floor((90-lat)/180*map.height))),k=(ty*map.width+tx)*4;
    const [red,green,blue,alpha]=geosColor(frame.layer,geosSample(frame,lat,lon)),mix=alpha/255,shade=.55+.45*z;
    img.data.set([Math.round(source[k]!*shade*(1-mix)+red*mix),Math.round(source[k+1]!*shade*(1-mix)+green*mix),Math.round(source[k+2]!*shade*(1-mix)+blue*mix),255],(y*192+x)*4);
   }c.putImageData(img,0,0);if(active)setHref(canvas.toDataURL("image/png"));
  }catch{/* keep original Earth art if texture cannot be read */}};picture.src=import.meta.env.BASE_URL+"textures/earth_atmos_2048.jpg";return()=>{active=false;picture.onload=null}
 },[frame]);
 return frame&&href?<image href={href} x="72" y="72" width="156" height="156" aria-label="GEOS modeled Earth atmospheric layer, geographic Greenwich view"/>:null;
}
