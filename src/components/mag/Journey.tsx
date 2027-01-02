import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { encodePassport, status, type Passport } from "@/lib/space/event-passport";
import { eventById, REPLAY_EVENTS } from "@/lib/space/replay";
import { CCMC_SCOREBOARD_PAGE, ensemble, type CmeArchive } from "@/lib/space/ccmc";
import { checkpointIndex, historicalCheckpoints, observationCheckpoints, type JourneyMode, type JourneySelection } from "@/lib/space/journey";
import { fmtUtcS } from "./ui";
import "./journey.css";
import SolarSystem from "./SolarSystem";
import {AtmosphereControl,AtmosphereDisc,useAtmosphere} from "./AtmosphereControl";
import type {GeosFrame} from "@/lib/space/geos-atmosphere";
import {writeGeosSelection} from "@/lib/space/journey";
const SunMagnetic = lazy(() => import("./SunMagnetic"));

export function JourneyModes({mode,onMode}:{mode:JourneyMode;onMode:(m:JourneyMode)=>void}) {
  return <nav className="journey-mode-switch" aria-label="Observatory view">{(["earth","journey","sun","solar-system"] as const).map((m,i)=><button key={m} type="button" aria-pressed={mode===m} onClick={()=>onMode(m)}>{["Earth","Sun–Earth","Sun","Solar System"][i]}</button>)}</nav>;
}
function SunArt(){
  const id=useId();
  return <svg viewBox="0 0 300 300" className="journey-body-svg" aria-hidden="true" focusable="false"><defs>
    <radialGradient id={id+"corona"}><stop stopColor="#f8c36d" stopOpacity=".8"/><stop offset=".61" stopColor="#e87b2e" stopOpacity=".2"/><stop offset="1" stopColor="#f17825" stopOpacity="0"/></radialGradient>
    <radialGradient id={id+"disk"} cx=".35" cy=".32"><stop stopColor="#fff6bc"/><stop offset=".55" stopColor="#f8ae47"/><stop offset=".86" stopColor="#db5720"/><stop offset="1" stopColor="#803224"/></radialGradient>
    <clipPath id={id+"clip"}><circle cx="150" cy="150" r="91"/></clipPath>
  </defs><circle cx="150" cy="150" r="149" fill={"url(#"+id+"corona)"}/>
  {Array.from({length:24},(_,i)=><path key={i} d="M150 57 Q135 23 150 14 Q162 30 150 57" transform={`rotate(${i*15} 150 150)`} fill="none" stroke="#ffbb6a" strokeOpacity={.13+(i%3)*.08}/>)}
  <circle cx="150" cy="150" r="91" fill={"url(#"+id+"disk)"} stroke="#ffc67f"/>
  <g clipPath={"url(#"+id+"clip)"} fill="none" stroke="#ffda91" strokeOpacity=".24">{Array.from({length:45},(_,i)=><path key={i} d={`M${(i*73)%200+45} ${(i*67)%200+50}q9 -9 19 0t19 0`}/>)}</g>
  <circle cx="150" cy="150" r="95" fill="none" stroke="#ff9e51" strokeOpacity=".55"/></svg>;
}
function EarthArt({atmosphere}:{atmosphere:GeosFrame|null}){
  const id=useId();
  return <svg viewBox="0 0 340 300" className="journey-body-svg" aria-hidden="true" focusable="false"><defs>
   <radialGradient id={id+"ocean"} cx=".25" cy=".3" r=".85"><stop stopColor="#368cb2"/><stop offset=".65" stopColor="#1b527c"/><stop offset="1" stopColor="#091222"/></radialGradient>
   <radialGradient id={id+"air"}><stop offset=".72" stopColor="#65c6ed" stopOpacity="0"/><stop offset=".88" stopColor="#65c6ed" stopOpacity=".36"/><stop offset="1" stopColor="#65c6ed" stopOpacity="0"/></radialGradient>
   <clipPath id={id+"earth"}><circle cx="150" cy="150" r="78"/></clipPath>
   <linearGradient id={id+"shade"}><stop offset=".2" stopColor="#06101c" stopOpacity="0"/><stop offset="1" stopColor="#06101c" stopOpacity=".85"/></linearGradient>
  </defs>
  <path d="M337 41C242 55 206 14 146 14C53 14 12 79 12 150S53 286 146 286C206 286 242 245 337 259" fill="none" stroke="#569ee7" strokeWidth="1.5" opacity=".58"/>
  <g fill="none" stroke="#72e6da" strokeLinecap="round">{[0,1,2].map(i=><g key={i} opacity={.8-i*.2}><path d={`M150 72C${78-i*21} ${24-i*5} ${43-i*13} 95 ${43-i*13} 150S${78-i*21} ${276+i*5} 150 228`}/><path d={`M150 72C${235+i*35} ${23-i*4} ${251+i*35} 95 ${251+i*35} 150S${235+i*35} ${277+i*4} 150 228`}/></g>)}</g>
  <circle cx="150" cy="150" r="91" fill={"url(#"+id+"air)"}/>
  <circle cx="150" cy="150" r="78" fill={"url(#"+id+"ocean)"} stroke="#9ad8ed"/>
  <g clipPath={"url(#"+id+"earth)"} fill="#79bfa4"><path d="M80 132L92 105 118 91 132 104 124 116 133 128 113 141 106 134 96 139ZM118 143L137 146 151 163 143 187 130 211 122 187 111 164ZM167 105L185 88 215 108 204 124 181 119 160 129ZM169 133L196 130 215 149 200 173 189 197 173 178 160 149ZM205 184L220 177 236 188 224 203Z"/>
  <path d="M72 150H228M150 72V228" stroke="#bce3eb" strokeOpacity=".13" fill="none"/>
  <rect x="72" y="72" width="156" height="156" fill={"url(#"+id+"shade)"}/><AtmosphereDisc frame={atmosphere}/></g>
  <g stroke="#acf8d3" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".8"><path d="M115 88Q150 67 183 88M115 212Q150 233 183 212"/></g>
  <g fill="#e6fffa" stroke="#66e7d1"><circle cx="150" cy="72" r="3.5"/><circle cx="150" cy="228" r="3.5"/></g>
  <g fill="#c5e8e9" fontSize="10" textAnchor="middle"><text x="150" y="62">N</text><text x="150" y="244">S</text></g>
  </svg>;
}

type Props={mode:"journey"|"sun"|"solar-system";onMode:(m:JourneyMode)=>void;selection:JourneySelection;onSelection:(s:JourneySelection)=>void;snapshot:Passport|null;frozen?:boolean;reducedMotion:boolean;archive?:CmeArchive|undefined;archiveFailed?:boolean;onClose:()=>void;modal?:boolean};
/** Shared observatory mode. Artwork is explicitly schematic and never encodes a measured trajectory. */
export default function Journey(props:Props){
 if(props.mode==="solar-system")return <SolarSystem selection={props.selection} onSelection={props.onSelection} captured={props.snapshot?.captured??null} frozen={props.frozen??false} onClose={props.onClose} modal={props.modal??true} nav={<JourneyModes mode={props.mode} onMode={props.onMode}/>}/>;
 return <JourneyInner {...props} mode={props.mode}/>;
}
function JourneyInner({mode,onMode,selection,onSelection,snapshot,frozen=false,reducedMotion,archive,archiveFailed,onClose,modal=true}:Omit<Props,"mode">&{mode:"journey"|"sun"}){
  const ref=useRef<HTMLDialogElement>(null);
  const [playing,setPlaying]=useState(false);
  const [copied,setCopied]=useState("");
  const [solarOpen,setSolarOpen]=useState(false);
  const [osReduced,setOsReduced]=useState(false);
  const event=selection.event?eventById(selection.event):null;
  const geosBlocked=event?"Atmosphere hidden for curated historical chronology; choose latest source context to show the separate archive.":null;
  const geos=useAtmosphere(mode==="journey"&&!geosBlocked?selection.atmosphere:undefined,selection.geosFrame);
  const rows=event?historicalCheckpoints(event):observationCheckpoints(snapshot);
  const n=rows.length,index=checkpointIndex(selection.stage,n),row=rows[index];
  const stop=()=>setPlaying(false);
  useEffect(()=>{if(!modal)return;const d=ref.current;if(!d)return;d.showModal();return()=>d.close();},[modal]);
  useEffect(()=>{const mq=window.matchMedia("(prefers-reduced-motion: reduce)");const sync=()=>setOsReduced(mq.matches);sync();mq.addEventListener("change",sync);return()=>mq.removeEventListener("change",sync);},[]);
  useEffect(()=>{if(reducedMotion||osReduced||index>=n-1)setPlaying(false);},[reducedMotion,osReduced,index,n]);
  useEffect(()=>{if(!playing||reducedMotion||osReduced||index>=n-1)return;const timer=window.setTimeout(()=>onSelection({...selection,stage:index+1}),2200);return()=>window.clearTimeout(timer);},[playing,reducedMotion,osReduced,index,n,selection.event,onSelection]); // discrete, opt-in chapter playback
  function choose(stage:number){stop();onSelection({...selection,stage:checkpointIndex(stage,n)});}
  async function share(){const url=new URL(location.href);url.searchParams.set("view",mode);url.searchParams.set("journeyStage",String(index));writeGeosSelection(url.searchParams,selection);if(event)url.searchParams.set("journeyEvent",event.id);else {url.searchParams.delete("journeyEvent");if(snapshot)url.searchParams.set("event",encodePassport(snapshot));}const link=url.href;setCopied(link);try{await navigator.clipboard.writeText(link);}catch{/* selectable copy fallback */}}
  const cme=archive?.events[0],ens=cme?ensemble(cme):null;
  const body=<div className="journey-shell" data-mode={mode}>
    <header className="journey-header"><div><small>MAGNETOSPHERE / OBSERVATORY</small><h1>{mode==="sun"?"The Sun":"Sun → Earth"}</h1></div><JourneyModes mode={mode} onMode={m=>{stop();onMode(m);}}/></header>
    <div className="journey-sourcebar"><label><span>Explore</span><select value={event?.id??""} aria-label="Journey event" onChange={e=>{stop();onSelection({...selection,event:e.target.value||null,stage:0});}}>
      <option value="">{frozen?"Shared snapshot":"Latest source context"}</option>{REPLAY_EVENTS.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label><span>{event?"HISTORICAL · DATE PRECISION":frozen?"SHARED SNAPSHOT · UNVERIFIED":"LATEST AVAILABLE READINGS"}</span></div>
    <figure className="journey-visual" data-phase={row?.phase??"idle"} aria-label="Illustrative Sun and Earth, not to scale">
      <div className="journey-sun"><SunArt/><strong>☉ SUN</strong><span>Solar activity</span></div>
      {mode==="journey"&&<><div className="journey-space"><span>L1</span><i/><small>Upstream monitor</small></div><div className="journey-earth"><EarthArt atmosphere={geos.frame}/><strong>EARTH</strong><span>{geos.frame?"Archived GEOS model · Greenwich view":"Magnetic shield"}</span></div></>}
      <figcaption>SCHEMATIC · not to scale · no measured path or event-specific field/aurora</figcaption>
    </figure>
    {mode==="journey"&&<AtmosphereControl selection={selection} onSelection={onSelection} state={geos} blocked={geosBlocked} reduced={reducedMotion}/>}
    {mode==="sun"&&<div className="journey-solar-context"><strong>GOES · X-ray context</strong><span>{!event&&snapshot?.sun?`${snapshot.sun.flux.toExponential(2)} W/m² · ${fmtUtcS(snapshot.sun.t)} · ${status(snapshot,"sun")}`:"Event-specific X-ray reading unavailable"}</span><a href="https://www.swpc.noaa.gov/products/goes-x-ray-flux" target="_blank" rel="noreferrer">NOAA source ↗</a></div>}
    <section className="journey-story" aria-label="Journey checkpoint">
      <div><small>{row?.kind??"SOURCE DATA UNAVAILABLE"}</small><h2>{row?.label??"Waiting for evidence"}</h2></div>
      <div className="journey-clock">{row?.date?row.date+" UTC date":row?.at?fmtUtcS(row.at):"—"}{event&&index>0&&<small>{Math.round((Date.parse(row!.date!)-Date.parse(rows[0]!.date!))/86400000)} calendar days from first milestone</small>}</div>
      <p>{row?.detail??"No valid readings loaded. Select a curated historical chronology or return to Earth. No event is inferred."} {row&&<a href={row.source} target="_blank" rel="noreferrer">Source ↗</a>}</p>
    </section>
    <section className="journey-transport" aria-label="Journey playback">
      <button type="button" onClick={()=>choose(index-1)} disabled={index===0} aria-label="Previous checkpoint">←</button>
      <button type="button" disabled={n<2||index>=n-1||reducedMotion||osReduced} onClick={()=>setPlaying(v=>!v)} aria-label={playing?"Pause journey":"Play journey"}>{playing?"Pause":"Play"}</button>
      <label><span>Checkpoint {n?index+1:0}/{n}</span><input type="range" aria-label="Journey checkpoint" min={0} max={Math.max(0,n-1)} step={1} value={index} disabled={n<2} onChange={e=>choose(Number(e.target.value))}/></label>
      <button type="button" onClick={()=>choose(index+1)} disabled={index>=n-1} aria-label="Next checkpoint">→</button>
      <button type="button" onClick={share}>Share</button>
    </section>
    {(reducedMotion||osReduced)&&<small className="journey-note">Reduced motion or low-power mode: manual checkpoints only.</small>}
    {copied&&<label className="journey-copy">Shareable view<input aria-label="Journey share link" readOnly value={copied} onFocus={e=>e.target.select()}/></label>}
    <details className="journey-evidence"><summary>Evidence & three independent clocks</summary>
      <div className="journey-clocks">
        <article><h3>1 · Electromagnetic</h3><p>{!event&&snapshot?.sun?fmtUtcS(snapshot.sun.t)+" · "+status(snapshot,"sun"):"Event-specific GOES X-ray sample not in this replay."}</p><small>GOES near-Earth observation; no inferred flare emission time.</small></article>
        <article><h3>2 · Energetic particles</h3><p>No event-specific energetic proton arrival series in this view.</p><small>Bulk L1 proton density is not energetic particle flux. <a href="https://www.swpc.noaa.gov/products/goes-proton-flux" target="_blank" rel="noreferrer">NOAA GOES proton flux ↗</a></small></article>
        <article><h3>3 · CME / solar wind</h3><p>{!event&&snapshot?.wind?fmtUtcS(snapshot.wind.t)+" · "+status(snapshot,"wind"):"No matched L1 measurement in this replay."}</p><small>Nominal L1 transit uses the existing passport model, not a measured solar trajectory.</small></article>
      </div>
      <p>{event?event.scope:"Independent observations on a shared UTC axis; they do not establish a shared eruption, arrival or cause. Missing data is not quiet space weather."}</p>
      {!frozen&&!event&&<article className="journey-archive"><h3>CCMC CME Scoreboard · separate archive</h3><p>{archive?"Archive retrieved "+fmtUtcS(archive.fetchedAt)+(archiveFailed?" · refresh failed":""):"Archive unavailable or loading"}</p>{cme&&<p>Latest listed CME observation {fmtUtcS(cme.observedAt)}. {cme.arrivalAt?"Recorded L1 arrival "+fmtUtcS(cme.arrivalAt):cme.noArrivalObserved?"No arrival recorded by provider":ens?"Model-member spread "+fmtUtcS(ens.earliest)+" – "+fmtUtcS(ens.latest)+" ("+ens.n+" methods)":"No member timing available"}. Not linked to the current GOES or L1 samples.</p>}<a href={CCMC_SCOREBOARD_PAGE} target="_blank" rel="noreferrer">NASA CCMC source ↗</a></article>}
      {!frozen&&!event&&mode==="sun"&&<div><button type="button" aria-expanded={solarOpen} onClick={()=>setSolarOpen(v=>!v)}> {solarOpen?"Hide":"Show"} live SDO magnetogram & NOAA region context</button>{solarOpen&&<Suspense fallback={<p role="status">Loading solar evidence…</p>}><SunMagnetic now={snapshot?.captured??Date.now()} speed={snapshot&&status(snapshot,"wind")==="Current"?snapshot.wind?.v??null:null}/></Suspense>}</div>}
    </details>
    <p className="journey-note">Artwork is illustrative; any GEOS Earth disk uses its independently dated archived model and fixed geographic Greenwich view, not reconstructed Sun–Earth alignment. Solar event coordinates and the actual sunlight terminator are not reconstructed. Polar glow indicates context, not a visibility prediction. <button type="button" onClick={onClose}>Return to Earth</button></p>
  </div>;
  return modal?<dialog className="journey-dialog" ref={ref} aria-label="Sun Earth observatory" onCancel={e=>{e.preventDefault();onClose();}} onKeyDown={e=>e.stopPropagation()}>{body}</dialog>:<main className="journey-page">{body}</main>;
}
