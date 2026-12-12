import {useGlotec} from "@/lib/space/data";
import {GLOTEC_MAX_AGE} from "@/lib/space/glotec";
import {TecLegend} from "./TecInspector";
import {lazy,Suspense,useEffect,useMemo,useState} from "react";
import {useKp,useMag,useOvation,useWind,useSwpcAlerts,useGeoelectricLatest,useGoesMag} from "@/lib/space/data";
import {OPS_URLS} from "@/lib/space/ops";
import {feedDisplay,overlayCurrent} from "@/lib/space/observatory-ui";
import {broadcastMission,missionLayers} from "@/lib/space/science-missions";
import {ionoMap} from "@/lib/space/ionosphere";
import Ionosphere from "./Ionosphere";
import {efieldColorT} from "@/lib/space/geoelectric";
import {satStatus} from "@/lib/space/goes-mag";
import {coeffsAt,decimalYear,geomagneticPole,intensityGrid,poleMotion} from "@/lib/space/igrf";
import {issuedBroadcastBulletin} from "@/lib/space/broadcast-bulletin";
import {broadcastSourceState,broadcastStory,canShowMeasurement,observationAge} from "@/lib/space/broadcast";
import {dynamicPressure,freshness,joinL1,kpLabel,laggedSample,propagationSeconds,shue,type Freshness,type L1Sample} from "@/lib/space/model";
import type {LayerKey} from "./Scene";
import {DIRECTOR_INTERVAL_MS,isDirectorShot,nextDirectorShot,shouldAutoDirect,type DirectorShot} from "@/lib/space/broadcast-director";
const Scene=lazy(()=>import("./Scene"));
const LAYERS:Record<LayerKey,boolean>={saa:false,poles:false,mp:true,bs:true,fl:true,tail:true,wind:true,aurora:true,axes:false,geo:false,labels:false,efield:false,goes:false,tec:false};
const BASE=import.meta.env.BASE_URL;
const fmt=(t:number)=>new Date(t).toISOString().slice(0,19).replace("T"," ")+" UTC";
const safeValue=(n:number|null,state:Freshness,digits=0)=>canShowMeasurement(state,n)?n.toFixed(digits):"—";
function Clock(){
 const [time,setTime]=useState(()=>Date.now());
 useEffect(()=>{const id=window.setInterval(()=>setTime(Date.now()),1000);return ()=>clearInterval(id);},[]);
 return <time dateTime={new Date(time).toISOString()} className="broadcast-clock">{fmt(time)}</time>;
}
function Trace({samples,keyName,label,now,color}:{samples:L1Sample[];keyName:"v"|"bz";label:string;now:number;color:string}){
 const data=samples.filter(s=>s.t>now-4*3600_000&&s.t<=now+60_000);
 const values=data.map(s=>s[keyName]).filter((v):v is number=>v!==null&&Number.isFinite(v));
 if(values.length<3)return <div className="broadcast-trace-missing">Four-hour history unavailable</div>;
 const low=Math.min(...values,keyName==="bz"?0:250),high=Math.max(...values,keyName==="bz"?0:750);
 const range=high-low||1,W=320,H=60;
 let d="",prev=-Infinity;
 for(const row of data){
  const v=row[keyName];
  if(v===null||!Number.isFinite(v)){prev=-Infinity;continue;}
  const x=Math.max(0,Math.min(W,(row.t-(now-4*3600_000))/(4*3600_000)*W));
  const y=H-((v-low)/range)*H;
  d+=(row.t-prev>150_000?"M":"L")+x.toFixed(1)+","+y.toFixed(1)+" ";
  prev=row.t;
 }
 return <svg viewBox="0 0 320 60" preserveAspectRatio="none" role="img" aria-label={label+" over the preceding four hours, source gaps not connected"}>
  <path d={d.trim()} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round"/>
 </svg>;
}
function Reading({label,value,unit,age,source,status,refreshFailed,children}:{label:string;value:string;unit:string;age:string;source:string;status:Freshness;refreshFailed:boolean;children?:React.ReactNode}){
 return <section className="broadcast-reading">
  <div className="broadcast-reading-top"><span>{label}</span><span className={"broadcast-source-state state-"+status}>{feedDisplay(status,refreshFailed).toUpperCase()}</span></div>
  <div className="broadcast-reading-number">{value==="—"?<strong className="broadcast-no-reading">NO CURRENT DATA</strong>:<><strong>{value}</strong><small>{unit}</small></>}</div>
  {children}
  <div className="broadcast-reading-foot"><span>{source}</span><span>{age}</span></div>
 </section>;
}
export default function BroadcastApp(){
 const wind=useWind(),mag=useMag(),kp=useKp(),ov=useOvation(),alerts=useSwpcAlerts();
 const [now,setNow]=useState(()=>Date.now());
 const [storyStep,setStoryStep]=useState(0);
 const [reducedMotion,setReducedMotion]=useState(false);
 const [params]=useState(()=>new URLSearchParams(typeof window==="undefined"?"":window.location.search));
 const mission=broadcastMission(params.get("mission"));
 const rfMission=mission?.id==="ionosphere";
 const rfMap=ionoMap(params.get("rf"));
 const nativeTec=rfMission&&params.get("rf")==="native";
 const tecQ=useGlotec(nativeTec);
 const gridQ=useGeoelectricLatest(mission?.id==="grid");
 const goesQ=useGoesMag(mission?.id==="geo");
 const requestedShot=params.get("shot");
 const [shot,setShot]=useState<DirectorShot>(()=>isDirectorShot(requestedShot)?requestedShot:"earth");
 const [cutting,setCutting]=useState(false);
 const motionDisabled=params.get("motion")==="off";
 const lowPower=params.get("quality")==="low";
 const safetyGuide=params.get("safe")==="1";
 const autoDirector=!mission&&shouldAutoDirect(params,reducedMotion);
 useEffect(()=>{
  const clock=window.setInterval(()=>setNow(Date.now()),15_000);
  const stories=window.setInterval(()=>setStoryStep(s=>(s+1)%6),32_000);
  const q=window.matchMedia("(prefers-reduced-motion: reduce)");
  const sync=()=>setReducedMotion(q.matches);
  sync();q.addEventListener("change",sync);
  document.title="MAGNETOSPHERE · LIVE BROADCAST VIEW";
  return ()=>{window.clearInterval(clock);window.clearInterval(stories);q.removeEventListener("change",sync);};
 },[]);
 // Stable editorial camera tour. Fade over the visual cut; data hooks keep updating.
 // Reduced-motion and fixed-shot captures never change viewpoint automatically.
 useEffect(()=>{
  if(!autoDirector){setCutting(false);return;}
  const pending=new Set<number>();
  const interval=window.setInterval(()=>{
   if(document.hidden)return;
   setCutting(true);
   const timer=window.setTimeout(()=>{
    setShot(s=>nextDirectorShot(s));
    setCutting(false);
    pending.delete(timer);
   },800);
   pending.add(timer);
  },DIRECTOR_INTERVAL_MS);
  return ()=>{window.clearInterval(interval);pending.forEach(t=>window.clearTimeout(t));};
 },[autoDirector]);
 const joined=useMemo(()=>joinL1(wind.data??[],mag.data??[]),[wind.data,mag.data]);
 const windAt=wind.data?.at(-1)??null,magAt=mag.data?.at(-1)??null,kpAt=kp.data?.at(-1)??null;
 const wState=freshness(windAt?.t??null,now,10*60_000,wind.isError&&!wind.data?.length);
 const mState=freshness(magAt?.t??null,now,10*60_000,mag.isError&&!mag.data?.length);
 const kState=freshness(kpAt?.t??null,now,6*3600_000,kp.isError&&!kp.data?.length);
 const oState=freshness(ov.data?.observed??null,now,30*60_000,ov.isError&&!ov.data);
 const sourceState=broadcastSourceState(wState,mState);
 // The rendered Shue boundary uses upstream observations propagated to an estimated arrival
 // time, not the latest unpropagated L1 value. If the inputs are stale, use a labeled reference.
 const lagged=sourceState==="current"?laggedSample(joined,now):null;
 const expectedArrival=lagged?lagged.t+propagationSeconds(lagged.v)*1000:0;
 const modelInput=lagged&&lagged.bz!==null&&now-expectedArrival<30*60_000&&now-expectedArrival>=-60_000?lagged:null;
 const model=useMemo(()=>modelInput?shue(dynamicPressure(modelInput.n,modelInput.v),modelInput.bz!):shue(2,0),[modelInput]);
 const hasOvation=oState==="live"&&!!ov.data?.points.length;
 const layers=mission?missionLayers(mission):LAYERS;
 const sceneCamera=mission?.camera??shot;
 const coreYear=decimalYear(Math.floor(now/86_400_000)*86_400_000);
 const core=useMemo(()=>{
  if(mission?.id!=="geomagnetic"&&mission?.id!=="aurora")return null;
  const c=coeffsAt(coreYear);
  return {year:coreYear,grid:intensityGrid(c,2),north:poleMotion(coreYear,true),south:poleMotion(coreYear,false),geomag:geomagneticPole(c)};
 },[mission?.id,coreYear]);
 const gridAt=gridQ.data?.map.t??null;
 const gridValid=mission?.id==="grid"&&overlayCurrent(gridAt,now,20*60_000)&&!!gridQ.data?.map.points.length;
 const gridPoints=useMemo(()=>gridValid?gridQ.data!.map.points.map(p=>[p.lon,p.lat,efieldColorT(p.mag)] as [number,number,number]):null,[gridValid,gridQ.data]);
 const goesScene=mission?.id==="geo"&&goesQ.data?[19,18].filter(s=>goesQ.data!.longitudes.has(s)).map(s=>{
  const status=satStatus(goesQ.data!.samples,s,goesQ.data!.longitudes.get(s)!,now);
  const valid=status.quality==="current";
  return {sat:s,lonWest:status.lonWest,state:valid?status.state:"no-data",hp:valid?status.latest?.hp??null:null};
 }):null;
 const goesCurrent=goesScene?.filter(s=>s.state!=="no-data").length??0;
 const boundaryCaption=modelInput?"Shue magnetopause · propagated L1 drivers":"REFERENCE MAGNETOSPHERE · CURRENT DRIVERS UNAVAILABLE";
 const tecValid=nativeTec&&!!tecQ.data&&overlayCurrent(tecQ.data.t,now,GLOTEC_MAX_AGE);
 const missionCaption=nativeTec?(tecValid?"GLOTEC COLUMN CONTENT · "+fmt(tecQ.data!.t)+(tecQ.isError?" · REFRESH FAILED":""):"GLOTEC NUMERICAL MODEL UNAVAILABLE"):rfMission?"NOAA IONOSPHERE MODEL · READ SOURCE UTC ON MAP":mission?.id==="grid"?(gridValid?"NOAA/USGS EMTF VECTOR MODEL · LOG ARROW LENGTH · "+fmt(gridAt!)+(gridQ.isError?" · REFRESH FAILED":""):"GEOELECTRIC MODEL UNAVAILABLE OR STALE")
  :mission?.id==="geo"?"GOES · "+goesCurrent+" OF 2 CURRENT INSTRUMENTS"+(goesQ.isError||goesQ.data?.partial?" · DEGRADED":"")+" · "+boundaryCaption
  :mission?.id==="geomagnetic"?"IGRF-14 MAIN FIELD MODEL · NOT STORM-TIME FIELD"
  :mission?.id==="aurora"?(hasOvation?"NOAA OVATION MODEL FORECAST"+(ov.isError?" · REFRESH FAILED":""):"AURORA MODEL UNAVAILABLE")
  :boundaryCaption;
 const dataBz=canShowMeasurement(mState,magAt?.bz??null)?magAt!.bz:null;
 const dataKp=canShowMeasurement(kState,kpAt?.kp??null)?kpAt!.kp:null;
 const story=broadcastStory(storyStep,dataBz,dataKp);
 const streamLabel=(sourceState==="current"?"NOAA INPUTS CURRENT":sourceState==="partial"?"PARTIAL NOAA INPUTS":"NOAA INPUTS UNAVAILABLE")+(wind.isError||mag.isError?" · REFRESH FAILED":"");
 const kpSummary=dataKp!==null?kpLabel(dataKp):"Kp unavailable";
 const bulletin=issuedBroadcastBulletin(alerts.isError?null:alerts.data??null,now,alerts.dataUpdatedAt||null);
 const nominalTransit=canShowMeasurement(wState,windAt?.v??null)?Math.round(propagationSeconds(windAt!.v)/60):null;
 return <main className={"broadcast-screen"+(safetyGuide?" broadcast-safe-guide":"")} aria-label="Magnetosphere continuous live broadcast view">
  {(!rfMission||nativeTec)&&<div className="broadcast-scene" aria-hidden="true">
   <Suspense fallback={<div className="broadcast-scene-loading">INITIALIZING EARTH OBSERVATORY</div>}>
    <Scene tec={tecValid?tecQ.data??null:null} layers={{...layers,aurora:layers.aurora&&hasOvation}} efield={gridPoints} efieldVectors={gridValid?gridQ.data?.map.points??null:null} goes={goesScene} r0={model.r0} alpha={model.alpha}
      speed={canShowMeasurement(wState,windAt?.v??null)?windAt!.v:null}
      time={now} aurora={hasOvation?ov.data!.points:null} preset={sceneCamera} presetNonce={0}
      cinematic={!mission&&!motionDisabled} reducedMotion={motionDisabled||reducedMotion}
      lowPower={lowPower} fieldDetail="balanced" baseline={!modelInput} core={core}/>
   </Suspense>
   <div className={"broadcast-director-scrim"+(cutting?" active":"")} aria-hidden="true"/>
  </div>}
  <div className="broadcast-vignette" aria-hidden="true"/>
  {rfMission&&!nativeTec&&<div className="broadcast-ionosphere"><Ionosphere fixedMap={rfMap.id}/></div>}
  <header className="broadcast-header">
   <div className="broadcast-identity"><div className="broadcast-symbol" aria-hidden="true">✳</div><div><div className="broadcast-wordmark">MAGNETOSPHERE</div><div className="broadcast-tagline">EARTH NOW <span> / SPACE WEATHER OBSERVATORY</span></div></div></div>
   <div className="broadcast-timebox"><span className={"broadcast-live-pill "+sourceState}><span className="broadcast-pulse" aria-hidden="true"/> {streamLabel}</span><Clock/></div>
  </header>
  <a className={"broadcast-noaa-bulletin type-"+bulletin.kind} href={OPS_URLS.alertsPage} target="_blank" rel="noreferrer" aria-label={"Official NOAA issued products: "+bulletin.heading+". "+bulletin.message}>
   <span className="broadcast-bulletin-head">{bulletin.heading}</span>
   <span className="broadcast-bulletin-message">{bulletin.message}</span>
   <span className="broadcast-bulletin-stamp">{bulletin.issuance} · NOAA SWPC ↗</span>
  </a>
  <div className="broadcast-scene-caption"><span className="broadcast-scene-index">VIEW / {mission?mission.title.toUpperCase():shot.toUpperCase()}</span>
   <span className="broadcast-director-status">{mission?"DEDICATED SCIENCE MISSION · FIXED VIEW":autoDirector?"AUTOMATED CAMERA TOUR · NEW VIEW ABOUT EVERY SIX MINUTES":"FIXED OBS CAMERA"}</span><span className="broadcast-scene-caption-line">{missionCaption}</span>{nativeTec&&<TecLegend/>}</div>
  <aside className="broadcast-left" aria-label="Live NOAA space weather measurements">
   <div className="broadcast-section-title"><span>01 / LIVE TELEMETRY</span><span>NOAA SWPC</span></div>
   <Reading label="SOLAR WIND SPEED" value={safeValue(windAt?.v??null,wState)} unit="km/s"
    status={wState} refreshFailed={wind.isError} source="L1 plasma · observed" age={observationAge(now,windAt?.t??null)}>
    <Trace samples={joined} keyName="v" label="Solar wind speed" now={now} color="#f1b778"/>
   </Reading>
   <Reading label="INTERPLANETARY Bz" value={safeValue(magAt?.bz??null,mState,1)} unit="nT"
    status={mState} refreshFailed={mag.isError} source="L1 GSM Bz · observed" age={observationAge(now,magAt?.t??null)}>
    <Trace samples={joined} keyName="bz" label="Interplanetary magnetic Bz" now={now} color="#6ae4d7"/>
   </Reading>
   <Reading label="PLANETARY Kp" value={safeValue(kpAt?.kp??null,kState,1)} unit="/ 9"
    status={kState} refreshFailed={kp.isError} source="NOAA · 3-hour index" age={observationAge(now,kpAt?.t??null)}>
    <p className="broadcast-kp-context">{kpSummary}</p>
   </Reading>
   <div className="broadcast-model-chip"><span>MODELLED DAYSIDE BOUNDARY</span><strong>{modelInput?model.r0.toFixed(1)+" Rᴇ":"REFERENCE"}</strong><small>Shue 1998 · not measured</small>{nominalTransit!==null&&<small className="broadcast-transit">L1 → Earth nominal transit: ≈{nominalTransit} min at measured wind speed; uncertain</small>}</div>
  </aside>
  <aside className="broadcast-right" aria-label="Space weather science explainer">
   <div className="broadcast-section-title"><span>02 / THE BIG PICTURE</span><span>FIELD NOTES</span></div>
   {rfMission?<article className="broadcast-story"><p className="broadcast-story-eyebrow">IONOSPHERE / RADIO PROPAGATION</p><h1>Earth’s charged atmosphere.</h1><p className="broadcast-story-body">Electron content affects satellite signal delay. D-region absorption affects HF radio. These models describe different phenomena, not a confirmed outage.</p><p className="broadcast-story-credit">NOAA SWPC · independent product clocks</p></article>:<article key={storyStep} className="broadcast-story" aria-live="off">
    <p className="broadcast-story-eyebrow">{story.eyebrow}</p>
    <h1>{story.title}</h1>
    <p className="broadcast-story-body">{story.body}</p>
    <p className="broadcast-story-credit">{story.credit}</p>
    <div className="broadcast-story-index" aria-label={"Story "+(storyStep+1)+" of 6"}>{Array.from({length:6},(_,i)=><span key={i} className={i===storyStep?"current":""}/>)}</div>
   </article>}
   <div className="broadcast-aurora">
    <span>NOAA OVATION AURORA MODEL</span>
    <strong>{hasOvation?(ov.isError?"NOWCAST AVAILABLE · REFRESH FAILED":"NOWCAST AVAILABLE"):"NOWCAST UNAVAILABLE"}</strong>
    <small>{hasOvation&&ov.data?.forecast?"Model target "+fmt(ov.data.forecast):"No validated current aurora overlay"}</small>
   </div>
  </aside>
  <footer className="broadcast-bottom">
   <div className="broadcast-bottom-status"><span className="broadcast-footer-dot"/>NOAA IN-SITU MEASUREMENTS <span>+</span> {rfMission?"IONOSPHERE MODEL PRODUCTS":"EMPIRICAL / ILLUSTRATIVE 3D MODEL"}</div>
   <div className="broadcast-bottom-source">{rfMission?"NOAA SWPC GloTEC / D-RAP · independent model UTC · native TEC uses validated source time · Not a hazard alert":mission?.id==="grid"?"Ground E-field: NOAA/USGS EMTF model · L1 & Kp: NOAA SWPC · Not a hazard alert":mission?.id==="geo"?"GOES magnetometers: NOAA SWPC · Boundary: Shue 1998 · Not a hazard alert":mission?.id==="geomagnetic"?"Main field: IGRF-14 model · L1 & Kp: NOAA SWPC · Not a hazard alert":"Measurements: NOAA SWPC L1 & Kp · Aurora: NOAA OVATION model · Geometry: Shue 1998 · Not a hazard alert"}</div>
   <a className="broadcast-open" href={BASE} aria-label="Open interactive Magnetosphere observatory"><strong>EXPLORE LIVE <span aria-hidden>↗</span></strong><span className="broadcast-viewer-url">svyable.github.io/magnetosphere</span></a>
  </footer>
  {safetyGuide&&<div className="broadcast-calibration" aria-hidden="true">5% TITLE-SAFE BOUNDARY · DISABLE ?safe=1 BEFORE STREAMING</div>}
 </main>;
}
