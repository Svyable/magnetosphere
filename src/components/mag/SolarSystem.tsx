import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { PLANETS, PLANET_MAPS, planetId, planetEpoch, planetPositions, HORIZONS, EPHEMERIS_SOURCE, JRM33_PAPER } from "@/lib/space/solar-system";
import type { JourneySelection } from "@/lib/space/journey";
import "./solar-system.css";
import FlybyReplay from "./FlybyReplay";
import {FLYBYS,flybySample} from "@/lib/space/planetary-flyby";

type Props={selection:JourneySelection;onSelection:(s:JourneySelection)=>void;captured:number|null;frozen:boolean;onClose:()=>void;modal:boolean;nav:ReactNode};
function PlanetArt({planet}:{planet:typeof PLANETS[number]}){
 const id=useId(),j=planet.id==="Jupiter",m=planet.id==="Mars",s=planet.id==="Saturn";
 return <svg viewBox="0 0 290 250" className="planet-art" role="img" aria-label={planet.name+" illustrative planet portrait; no field measurement"}>
  <defs><radialGradient id={id+"disk"} cx=".31" cy=".28" r=".85"><stop stopColor={planet.color}/><stop offset=".52" stopColor={planet.color}/><stop offset="1" stopColor="#09131d"/></radialGradient>
  <clipPath id={id+"clip"}><circle cx="145" cy="125" r="82"/></clipPath><radialGradient id={id+"halo"}><stop offset=".55" stopColor={planet.color} stopOpacity=".16"/><stop offset="1" stopColor={planet.color} stopOpacity="0"/></radialGradient></defs>
  <circle cx="145" cy="125" r="124" fill={"url(#"+id+"halo)"} />
  {s&&<ellipse cx="145" cy="125" rx="132" ry="25" transform="rotate(-17 145 125)" stroke="#dfc998" strokeWidth="11" opacity=".65" fill="none"/>}
  <circle cx="145" cy="125" r="82" fill={"url(#"+id+"disk)"} stroke={planet.color} strokeOpacity=".65"/>
  <g clipPath={"url(#"+id+"clip)"}>
   {j&&Array.from({length:11},(_,i)=><path key={i} d={`M56 ${47+15*i} Q104 ${38+15*i} 145 ${48+15*i}T237 ${45+15*i}v9Q188 ${61+15*i} 145 ${57+15*i}T56 ${56+15*i}Z`} fill={i%2?"#845743":"#ffddac"} opacity={.22+(i%3)*.12}/>)}
   {j&&<ellipse cx="178" cy="150" rx="24" ry="11" fill="#b4503b" opacity=".85"/>}
   {m&&<g fill="#7e4330" opacity=".58"><path d="M64 113l35-30 28 12 13 27-24 21-32-14Z"/><path d="M149 152l37-17 41 20-6 32-38 25-26-21Z"/><path d="M142 56l29 13-10 25-35-9Z"/>{[0,1,2,3,4,5,6,7,8].map(i=><circle key={i} cx={86+(i*43)%120} cy={70+(i*37)%123} r={3+i%5}/>)}</g>}
   {m&&<path d="M99 190Q145 212 189 190Q168 210 145 207Q124 207 99 190Z" fill="#f3ddcd" opacity=".8"/>}
   {planet.id==="Earth"&&<g fill="#7dbda0"><path d="M65 109L87 77 119 71 131 88 116 107 128 124 105 136 89 126ZM113 137L140 143 149 160 131 199 118 169ZM164 79L184 65 215 90 200 118 166 116ZM164 125L197 128 211 145 188 184 170 161ZM209 176L228 178 233 191 215 198Z"/></g>}
   {!j&&!m&&planet.id!=="Earth"&&<g fill="none" stroke="#f8edda" opacity=".18">{Array.from({length:6},(_,i)=><path key={i} d={`M62 ${60+i*21}Q145 ${84+i*21} 228 ${60+i*21}`}/>)}</g>}
  </g>
  {s&&<path d="M19 163Q145 158 271 87" fill="none" stroke="#e7d3ab" strokeOpacity=".65" strokeWidth="7"/>}
 </svg>;
}
export default function SolarSystem({selection,onSelection,captured,frozen,onClose,modal,nav}:Props){
 const ref=useRef<HTMLDialogElement>(null),id=useId();
 const [showImage,setShowImage]=useState(false),[imageState,setImageState]=useState<"loading"|"loaded"|"unavailable">("loading"),[share,setShare]=useState("");
 const planet=PLANETS.find(p=>p.id===planetId(selection.planet))!;
 const epoch=planetEpoch(selection.planetDate,captured??Date.now()),day=new Date(epoch).toISOString().slice(0,10);
 let positions:ReturnType<typeof planetPositions>=[];
 try{positions=planetPositions(epoch)}catch{/* fail closed: mission metadata stays available */}
 const pos=positions.find(p=>p.id===planet.id);
 const map=planet.id==="Jupiter"?PLANET_MAPS.Jupiter:planet.id==="Mars"?PLANET_MAPS.Mars:null;
 useEffect(()=>{if(!modal)return;const d=ref.current;if(!d)return;d.showModal();return()=>d.close();},[modal]);
 function clearFlyby():JourneySelection{const next={...selection};delete next.flyby;delete next.flybySample;return next;}
 function pick(value:string){setShowImage(false);setImageState("loading");setShare("");onSelection({...clearFlyby(),planet:planetId(value),planetDate:day});}
 function date(value:string){setShare("");onSelection({...selection,planet:planet.id,planetDate:new Date(planetEpoch(value,epoch)).toISOString().slice(0,10)});}
 async function copy(){const u=new URL(location.href);u.searchParams.set("view","solar-system");u.searchParams.set("planet",planet.id.toLowerCase());u.searchParams.set("planetDate",day);if(planet.id==="Jupiter"&&selection.flyby){u.searchParams.set("flyby",selection.flyby);u.searchParams.set("flybySample",String(flybySample(selection.flybySample??(selection.flyby==="pj46"?255:60),FLYBYS[selection.flyby].rows)));}else{u.searchParams.delete("flyby");u.searchParams.delete("flybySample");}setShare(u.href);try{await navigator.clipboard.writeText(u.href)}catch{/* selectable fallback */}}
 const body=<div className="journey-shell solar-atlas">
 <header className="journey-header"><div><small>MAGNETOSPHERE / PLANETARY ATLAS</small><h1>Solar System</h1></div>{nav}</header>
 <div className="solar-epoch"><label>Model epoch · UTC <input aria-label="Planetary epoch" type="date" min="1900-01-01" max="2100-12-31" value={day} onChange={e=>date(e.target.value)}/></label><button type="button" onClick={copy}>Share atlas</button>{frozen&&<span>Frozen Earth passport preserved</span>}</div>
 {share&&!selection.flyby&&<label className="journey-copy">Shareable atlas<input aria-label="Atlas share link" readOnly value={share} onFocus={e=>e.target.select()}/></label>}
 <nav className="solar-worlds" aria-label="Select planet">{PLANETS.map(p=><button key={p.id} type="button" aria-pressed={p.id===planet.id} onClick={()=>pick(p.id)}><i style={{background:p.color}}/><span>{p.name}</span></button>)}</nav>
 <div className="solar-grid">
  <figure className="solar-orbits"><svg viewBox="0 0 320 320" aria-label="Computed heliocentric positions at selected date, compressed radial scale" role="img">
   <defs><radialGradient id={id+"sun"}><stop stopColor="#fff8bc"/><stop offset=".32" stopColor="#ffd07d"/><stop offset=".58" stopColor="#f7903a" stopOpacity=".7"/><stop offset="1" stopColor="#f07b28" stopOpacity="0"/></radialGradient></defs>
   {[40,72,104,136].map(r=><circle key={r} cx="160" cy="160" r={r} stroke="#244258" strokeDasharray="2 5" fill="none"/>)}
   <path d="M160 11V309M11 160H309" stroke="#213b50" strokeDasharray="2 6"/>
   <circle cx="160" cy="160" r="23" fill={"url(#"+id+"sun)"}/><circle cx="160" cy="160" r="6" fill="#fff3b0"/>
   {positions.map(p=><g key={p.id} opacity={p.id===planet.id?1:.8}><title>{p.name}</title><circle cx={p.x} cy={p.y} r={p.id===planet.id?7:3.8} fill={p.color}/>{p.id===planet.id&&<><circle cx={p.x} cy={p.y} r="13" stroke="#c9fff6" fill="none"/><path d={`M160 160L${p.x} ${p.y}`} stroke={p.color} strokeDasharray="3 4" opacity=".6"/></>}</g>)}
  </svg>{!positions.length&&<p role="status">Computed positions unavailable for this epoch.</p>}<figcaption>Model geometry · heliocentric ecliptic longitude of date; distances compressed, sizes enlarged. No magnetic or solar-wind trajectory. <a href={EPHEMERIS_SOURCE} target="_blank" rel="noreferrer">Astronomy Engine (MIT)</a> · <a href={HORIZONS} target="_blank" rel="noreferrer">JPL Horizons for precise ephemerides</a>.</figcaption></figure>
  <section className="solar-planet" aria-label="Selected planet">
   <header><small>{planet.field}</small><h2>{planet.name}</h2></header>
   <PlanetArt planet={planet}/>
   <div className="solar-stats"><div><small>Sun distance · modeled</small><strong>{pos?pos.au.toFixed(3):"Unavailable"} <em>{pos?"AU":""}</em></strong></div><div><small>Ecliptic longitude</small><strong>{pos?pos.longitude.toFixed(1)+"°":"Unavailable"}</strong></div></div>
   <p>{planet.detail}</p>{planet.id==="Earth"&&<button type="button" onClick={onClose}>Open Earth Now</button>}
  </section>
 </div>

 {planet.id==="Jupiter"&&<div className="solar-receipt"><div><small>MEASURED ARCHIVES · JUNO FGM</small><h2>Spacecraft flybys</h2><p>Replay the original calibrated observations at Jupiter and Ganymede, independent of the atlas epoch.</p></div><button type="button" aria-expanded={!!selection.flyby} onClick={()=>{setShare("");onSelection({...clearFlyby(),planet:"Jupiter",planetDate:day,...(selection.flyby?{}:{flyby:"pj46" as const,flybySample:255})});}}>{selection.flyby?"Close":"Open"} Juno measured flyby recorder</button></div>}
 {planet.id==="Jupiter"&&selection.flyby&&<FlybyReplay selection={selection} onSelection={next=>{setShare("");onSelection(next)}} onShare={copy} share={share}/>}
 <section className="solar-receipt" aria-label="Planetary magnetic evidence"><div><small>SOURCE RECEIPT · {map?map.kind:"Mission context only"}</small><h2>{map?planet.id==="Jupiter"?"The Great Blue Spot":"Mars' magnetic remnants":"Magnetic environment"}</h2><p>{map?map.scope:"No planet-specific magnetic field arrays are ingested for this view. Missing evidence is not a zero field or a quiet magnetosphere."}</p></div>
 {map&&<><p className="solar-map-meta">{map.id} · published {map.published} · {map.credit}</p>
 {!frozen&&<button type="button" onClick={()=>{setShowImage(v=>!v);setImageState("loading")}} aria-expanded={showImage}>{showImage?"Hide":"Load"} original NASA science map</button>}
 {showImage&&!frozen&&<figure className="solar-map"><img key={map.id} src={map.image} alt={planet.name+" published NASA radial magnetic field map with source-provided color scale"} onLoad={()=>setImageState("loaded")} onError={()=>setImageState("unavailable")} hidden={imageState==="unavailable"}/>{imageState!=="loaded"&&<p role="status">{imageState==="unavailable"?"Source image unavailable; open the receipt below.":"Loading source image…"}</p>}<figcaption>{map.credit} · source-provided colors, not visible-light imagery. This graphic is not recomputed from raw vectors.</figcaption></figure>}
 <a href={map.source} target="_blank" rel="noreferrer">Original {map.id} receipt ↗</a><details><summary>Retrieved image receipt</summary><p>{map.retrieved} UTC date · JPEG {map.dimensions} · {map.bytes.toLocaleString("en-US")} bytes</p><p className="solar-map-meta">SHA-256 {map.sha256}</p><p>This is a prior download receipt, not a hash verification of a future remotely loaded image. No image bytes are mirrored here.</p></details>{planet.id==="Jupiter"&&<p>JRM33 used Juno vectors from 32 of its first 33 polar orbits. <a href={JRM33_PAPER} target="_blank" rel="noreferrer">2022 model paper ↗</a></p>}</>}
 <div className="solar-source-links"><a href={planet.source} target="_blank" rel="noreferrer">Mission context ↗</a><a href={planet.archive} target="_blank" rel="noreferrer">Data / mission archive ↗</a></div><p className="journey-note">No Earth NOAA live values are extrapolated here. Positions are calculated locally; source release dates are not observation times. Measured Juno flyby replays are separate from source maps; no MAVEN vectors, field-model evaluation or off-Earth forecasts are available in this phase.</p></section>
 <button type="button" onClick={onClose}>Return to Earth</button>
 </div>;
 return modal?<dialog className="journey-dialog" aria-label="Solar System atlas" ref={ref} onCancel={e=>{e.preventDefault();onClose()}} onKeyDown={e=>e.stopPropagation()}>{body}</dialog>:<main className="journey-page">{body}</main>;
}
