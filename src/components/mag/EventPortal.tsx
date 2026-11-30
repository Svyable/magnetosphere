import {useId} from "react";
import type {ReplayEvent,ReplayStage} from "@/lib/space/replay";
import "./EventPortal.css";

const PHASES:Record<ReplayStage["phase"],{label:string;caption:string;accent:string}>={
 solar:{label:"01 / SOLAR ACTIVITY",caption:"Conceptual view of an active Sun; not an event photograph.",accent:"#f9b86b"},
 transit:{label:"02 / INTERPLANETARY TRANSIT",caption:"Conceptual Sun–Earth relationship; no measured trajectory, distance or arrival time.",accent:"#a6b9ff"},
 earth:{label:"03 / EARTH RESPONSE",caption:"Conceptual magnetic environment; no reconstructed field, boundary or intensity.",accent:"#7edce9"},
 impact:{label:"04 / OBSERVED IMPACT",caption:"Conceptual Earth and atmospheric glow; not a measured aurora map or visibility forecast.",accent:"#a0e8c3"},
};

function PortalArtwork({phase}:{phase:ReplayStage["phase"]}){
 const id=useId();
 const sun=id+"-sun",earth=id+"-earth",sky=id+"-sky",glow=id+"-glow";
 const isSolar=phase==="solar",isTransit=phase==="transit",isEarth=phase==="earth";
 return <svg className="event-portal-art" viewBox="0 0 560 280" aria-hidden="true" focusable="false">
  <defs>
   <radialGradient id={sky}><stop stopColor="#182a4c"/><stop offset="1" stopColor="#070e20"/></radialGradient>
   <radialGradient id={sun}><stop stopColor="#fff1b0"/><stop offset=".72" stopColor="#ffb754"/><stop offset="1" stopColor="#b34226"/></radialGradient>
   <radialGradient id={earth} cx=".3" cy=".25" r=".8"><stop stopColor="#91d4e9"/><stop offset=".56" stopColor="#31668d"/><stop offset="1" stopColor="#101c36"/></radialGradient>
   <radialGradient id={glow}><stop stopColor="#ffb05a" stopOpacity=".42"/><stop offset="1" stopColor="#ffb05a" stopOpacity="0"/></radialGradient>
  </defs>
  <rect width="560" height="280" fill={"url(#"+sky+")"}/>
  {Array.from({length:35},(_,i)=><circle key={i} cx={(i*137+47)%550} cy={(i*71+13)%270} r={i%5===0?1.35:.65} fill="#d6e6fa" opacity={.22+(i%4)*.13}/>)}
  {isSolar&&<g>
   <circle cx="280" cy="142" r="139" fill={"url(#"+glow+")"}/>
   {[98,106,117].map((r,i)=><circle key={r} cx="280" cy="142" r={r} fill="none" stroke="#ffb35f" strokeOpacity={.21-i*.05}/>)}
   <circle cx="280" cy="142" r="86" fill={"url(#"+sun+")"}/>
   <path d="M220 89 Q250 12 302 68 Q325 31 348 92 M348 93 Q444 55 398 135" fill="none" stroke="#ffdd97" strokeWidth="3" strokeLinecap="round" opacity=".9"/>
   <path d="M208 127 Q275 99 347 126 M219 165 Q288 192 353 160" fill="none" stroke="#fff0bf" opacity=".28" strokeWidth="2"/>
  </g>}
  {isTransit&&<g>
   <circle cx="83" cy="140" r="95" fill={"url(#"+glow+")"}/>
   <circle cx="83" cy="140" r="51" fill={"url(#"+sun+")"}/>
   {[0,1,2].map(i=><path key={i} d={`M${145+i*45} ${72+i*12} Q${240+i*48} 140 ${145+i*45} ${208-i*12}`} fill="none" stroke="#e6a869" strokeOpacity={.65-i*.13} strokeWidth="3"/>)}
   <path d="M145 140H442" stroke="#9eabc5" strokeDasharray="4 9" opacity=".55"/>
   <circle cx="465" cy="140" r="27" fill={"url(#"+earth+")"} stroke="#9cd8ea" strokeWidth="1.5"/>
  </g>}
  {(isEarth||phase==="impact")&&<g>
   {isEarth&&[0,1,2,3].map(i=><ellipse key={i} cx={294+i*12} cy="140" rx={110+i*36} ry={54+i*15} transform="rotate(-23 280 140)" fill="none" stroke="#74cde6" strokeOpacity={.68-i*.12} strokeWidth="1.7"/>)}
   <circle cx="280" cy="140" r="83" fill="none" stroke="#72b9dc" strokeOpacity=".32" strokeWidth="8"/>
   <circle cx="280" cy="140" r="78" fill={"url(#"+earth+")"} stroke="#a4d8ee" strokeWidth="1.4"/>
   <path d="M222 107Q243 85 263 95L272 110 260 125 269 140 249 152 233 137 220 138ZM278 148L297 141 312 157 294 179 286 196 277 169ZM301 98L326 108 342 129 327 144 305 136 293 114Z" fill="#91b9ad" opacity=".65"/>
   {phase==="impact"&&<g fill="none" strokeLinecap="round">
    <path d="M212 104Q270 46 345 100 M217 111Q280 62 341 108" stroke="#83f4b1" strokeWidth="5" opacity=".72"/>
    <path d="M218 175Q280 221 342 174 M226 181Q282 212 333 181" stroke="#b29ef6" strokeWidth="4" opacity=".65"/>
   </g>}
  </g>}
 </svg>;
}

/** Presentation only: the parent owns the event and observation clocks. */
export default function EventPortal({event,stage,step}:{event:ReplayEvent;stage:ReplayStage;step:number}){
 const phase=PHASES[stage.phase];
 return <article className="event-portal" aria-label="Historical event portal" style={{borderColor:phase.accent+"60"}}>
  <div className="event-portal-copy" aria-live="polite">
   <p className="event-portal-eyebrow" style={{color:phase.accent}}>EVENT PORTAL / {event.period}</p>
   <h4>{event.id==="may-2024"?"Anatomy of a solar storm":event.name}</h4>
   <p className="event-portal-index">{phase.label} · CHAPTER {step+1}/{event.stages.length} · {stage.at} UTC DATE</p>
   <h5>{stage.title}</h5>
   <p>{stage.detail}</p>
   <a href={stage.source} target="_blank" rel="noreferrer">Evidence / context: {stage.sourceLabel} ↗</a>
  </div>
  <figure className="event-portal-figure">
   <PortalArtwork phase={stage.phase}/>
   <figcaption><strong>ILLUSTRATIVE · NOT OBSERVED</strong> — {phase.caption}</figcaption>
  </figure>
 </article>;
}
