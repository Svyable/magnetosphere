import {EarthImpact} from "./EarthImpact";
import Journey, { JourneyModes } from "./Journey";
import { journeyMode, readJourneySelection, writeGeosSelection, type JourneyMode } from "@/lib/space/journey";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { URLS, type useKp, type useWind, type useXray } from "@/lib/space/data";
import { XRAY_URL } from "@/lib/space/xray";
import { PUBLIC_LEDGER_URL } from "@/lib/space/ledger";
import { L1_DISTANCE_KM } from "@/lib/space/model";
import { arrival, decodePassport, encodePassport, passport, status, track, type Passport } from "@/lib/space/event-passport";
import { getLedger } from "./ForecastVerification";
import { fmtUtcS } from "./ui";
import "./event-passport.css";

type LiveProps = {
  now:number; sun:ReturnType<typeof useXray>; wind:ReturnType<typeof useWind>;
  kp:ReturnType<typeof useKp>; onClose:()=>void;
};

export function LivePassport({now,sun,wind,kp,onClose}:LiveProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [impact,setImpact]=useState(false);
  useEffect(()=>{
    const d = dialog.current!;
    d.showModal();
    return ()=>d.close();
  },[]);
  const score = useQuery({queryKey:["public-kp-forecast-ledger-v1"],queryFn:getLedger,
    retry:1,staleTime:900000,refetchInterval:1800000});
  const row = score.data?.rows.find(r=>r.band==="0–6h");
  const checked = track.safeParse({...row,latestCaptureAt:score.data?.latestCaptureAt,updatedAt:score.data?.updatedAt});
  const feeds = {sun,wind,kp,score};
  const failed = (Object.keys(feeds) as (keyof typeof feeds)[]).filter(k=>feeds[k].isError ||
    (k==="score" && !!row?.pairedPeriods && !checked.success));
  const result = passport.safeParse({
    version:1, captured:Math.max(now,sun.dataUpdatedAt,wind.dataUpdatedAt,kp.dataUpdatedAt,score.dataUpdatedAt),
    sun:sun.data?.long.at(-1)??null, wind:wind.data?.at(-1)??null, kp:kp.data?.at(-1)??null,
    score:checked.success?checked.data:null, failed, step:1,
  });
  return <dialog ref={dialog} className="ep-dialog" aria-label="Event Passport" onCancel={onClose}
    onKeyDown={e=>e.stopPropagation()}>
    <button className="btn-ghost" onClick={onClose}>Close · Esc</button>
    {result.success && impact ? <EarthImpact p={result.data} close={()=>setImpact(false)}/> : result.success ? <> <button className="btn" onClick={()=>setImpact(true)}>Earth impact ↗</button><Card data={result.data} replay={false} loading={Object.values(feeds).some(q=>q.isPending)}/></> :
      <p>Invalid source data. Passport unavailable.</p>}
  </dialog>;
}

export function ReplayPassport({token}:{token:string}) {
  const data = decodePassport(token);
  const [mode,setMode]=useState<JourneyMode>(()=>journeyMode(new URLSearchParams(location.search).get("view")));
  const [selection,setSelection]=useState(()=>readJourneySelection(new URLSearchParams(location.search)));
  useEffect(()=>{const url=new URL(location.href);if(mode==="earth"){url.searchParams.delete("view");url.searchParams.delete("journeyEvent");url.searchParams.delete("journeyStage");}else{url.searchParams.set("view",mode);url.searchParams.set("journeyStage",String(selection.stage));if(selection.event)url.searchParams.set("journeyEvent",selection.event);else url.searchParams.delete("journeyEvent");}if(mode==="solar-system"){if(selection.planet)url.searchParams.set("planet",selection.planet.toLowerCase());if(selection.planetDate)url.searchParams.set("planetDate",selection.planetDate);if(selection.flyby&&(!selection.planet||selection.planet==="Jupiter")){url.searchParams.set("flyby",selection.flyby);if(selection.flybySample!==undefined)url.searchParams.set("flybySample",String(selection.flybySample));else url.searchParams.delete("flybySample");}else{url.searchParams.delete("flyby");url.searchParams.delete("flybySample");}}else{url.searchParams.delete("planet");url.searchParams.delete("planetDate");url.searchParams.delete("flyby");url.searchParams.delete("flybySample");}writeGeosSelection(url.searchParams,selection);window.history.replaceState(null,"",url.href);},[mode,selection]);
  if(mode!=="earth")return <Journey mode={mode} onMode={setMode} selection={selection} onSelection={setSelection} snapshot={data} frozen reducedMotion={false} modal={false} onClose={()=>setMode("earth")}/>;
  return <main className="ep-replay"><div className="ep-dialog">
    <a href={location.pathname}>Open live Earth ↗</a>
    <JourneyModes mode={mode} onMode={setMode}/>
    {data ? <Card data={data} replay loading={false}/> : <p>Invalid or unsupported Event Passport. No readings loaded.</p>}
  </div></main>;
}

const sources = {sun:XRAY_URL,wind:URLS.wind,kp:URLS.kp,score:PUBLIC_LEDGER_URL};
const stages = ["Sun","L1","Earth"] as const;
const actions = ["Solar activity","What’s coming?","What could it affect?"];

function Card({data,replay,loading}:{data:Passport;replay:boolean;loading:boolean}) {
  const [step,setStep] = useState<Passport["step"]>(data.step);
  const [shared,setShared] = useState("");
  const p = {...data,step};
  const eta = arrival(p);
  const {wind,sun,kp,score} = p;
  const link = location.origin+location.pathname+"?event="+encodePassport(p);
  const key = (["sun","wind","kp"] as const)[step];
  const values = [sun ? sun.flux.toExponential(2)+" W/m²" : "—",
    wind ? wind.v+" km/s" : "—",kp ? "Kp "+kp.kp : "—"];
  const notes = [
    "GOES measures solar X-rays in the 0.1–0.8 nm band. This reading cannot identify the origin of the wind at L1.",
    "Plasma measured upstream. The estimate assumes constant speed over 1,500,000 km. Front tilt and spacecraft position can shift arrival.",
    "Planetary Kp summarizes magnetic disturbance over three hours. Strong activity can affect aurora visibility and navigation. Local impacts and outages cannot be inferred here."
  ];
  function download(){
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify({snapshot:p,sources,
      units:{time:"Unix ms UTC",flux:"W/m²",v:"km/s",n:"protons/cm³",kp:"Kp index"},
      nominalArrivalMs:eta,distanceKm:L1_DISTANCE_KM,method:"wind.t + round(1000 × distanceKm / wind.v), constant speed",
      scoreDefinition:"NOAA Kp, 0 to <6 h retrieval lead vs later observed slots, storm threshold Kp ≥ 5",
      replay:link},null,2)],{type:"application/json"}));
    a.download="event-"+p.captured+".json";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  return <article className="ep">
    <small>{replay?"SHARED SNAPSHOT · UNVERIFIED":"EARTH NOW · "+(loading?"LOADING SOURCES":"LATEST READINGS")}</small>
    <h2>Event Passport</h2>
    <p>{replay?"Status at capture":"As of"} · {fmtUtcS(p.captured)}</p>
    <div className="ep-route">
      {stages.map((stage,i)=><button key={stage} aria-pressed={step===i} onClick={()=>setStep(i as Passport["step"])}>
        <i aria-hidden="true"/><strong>{stage}</strong>{actions[i]}<b>{values[i]}</b>
        <span>{status(p,(["sun","wind","kp"] as const)[i]!)}</span>
      </button>)}
    </div>
    <div className="ep-detail" aria-live="polite">
      <a target="_blank" rel="noreferrer" href={sources[key]}>{["NOAA GOES · measured","NOAA L1 · measured","NOAA · planetary index"][step]} ↗</a>
      <p>{fmtUtcS(p[key]?.t)}{step===1 && wind && " · "+wind.n+" protons/cm³"}</p>
      <p>{notes[step]}</p>
    </div>
    <section>
      <small>L1 → EARTH · NOMINAL ARRIVAL</small>
      <strong>{eta ? fmtUtcS(eta) : "Timing unavailable"}</strong>
      {eta && wind && <p>From {fmtUtcS(wind.t)} · {Math.round((eta-wind.t)/60000)} min transit</p>}
      <p>Fixed-distance estimate · no verified timing interval or CME association.</p>
    </section>
    <section>
      <a href={sources.score} target="_blank" rel="noreferrer">Kp forecast record ↗</a> · 0 to &lt;6 h lead
      {score ? <>
        <p>{status(p,"score")} · last capture {fmtUtcS(score.latestCaptureAt)}</p>
        <strong>{score.maeKp.toFixed(2)} Kp mean absolute error</strong>
        <p>{score.pairedPeriods} paired periods · {score.missedStorms} of {score.observedStormPeriods} storm periods missed · {score.falseAlarms} false alarms</p>
      </> : <p>{status(p,"score")} · no score shown</p>}
      <p>Archived NOAA forecasts vs later NOAA observed Kp. Storm ≥ 5. This measures Kp forecast error only.</p>
    </section>
    <footer>
      <button className="btn" onClick={async()=>{setShared(link);try{await navigator.clipboard.writeText(link)}catch{/* selectable fallback below */}}}>Copy snapshot link</button>
      <button className="btn" onClick={download}>Save JSON</button>
      <a className="btn" href={link+"&view=journey"}>Explore Sun–Earth snapshot ↗</a>
    </footer>
    {shared && <label>Frozen link · select to copy<input readOnly value={shared} onFocus={e=>e.target.select()}/></label>}
  </article>;
}
