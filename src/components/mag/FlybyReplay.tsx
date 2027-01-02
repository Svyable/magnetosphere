import {useEffect,useId,useState} from "react";
import {FLYBYS,loadFlyby,flybySample,measure,segments,type FlybyId,type FieldSample,type FlybyProduct} from "@/lib/space/planetary-flyby";
import type {JourneySelection} from "@/lib/space/journey";
import "./flyby-replay.css";

type Props={selection:JourneySelection;onSelection:(s:JourneySelection)=>void;onShare:()=>void;share:string};
const fmt=(v:number,d=1)=>v.toLocaleString("en-US",{maximumFractionDigits:d,minimumFractionDigits:d});
const utc=(t:number)=>new Date(t).toISOString().replace("T"," ").replace("Z"," UTC");
function Track({rows,selected,product,plane,focus}:{rows:FieldSample[];selected:FieldSample;product:FlybyProduct;plane:"xy"|"xz";focus:boolean}){
 const marker=useId(),axis=plane==="xy"?1:2;
 const clip=useId();
 const extent=(focus?Math.max(3*product.radiusKm,Math.abs(selected.p[0]),Math.abs(selected.p[axis])):Math.max(product.radiusKm,...rows.map(r=>Math.max(Math.abs(r.p[0]),Math.abs(r.p[axis])))))*1.12;
 const scale=124/extent,x=(v:number)=>160+v*scale,y=(v:number)=>150-v*scale;
 const m=measure(selected),bx=m.mag>0?selected.b[0]/m.mag:0,by=m.mag>0?selected.b[axis]/m.mag:0;
 const sx=x(selected.p[0]),sy=y(selected.p[axis]);
 return <figure className="flyby-figure"><svg viewBox="0 0 320 300" role="img" aria-label={product.body+" body-fixed "+plane.toUpperCase()+" trajectory and selected measured magnetic direction"}>
  <defs><marker id={marker} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0 0L6 3L0 6Z" fill="#aef9e7"/></marker><clipPath id={clip}><rect x="27" y="17" width="266" height="266"/></clipPath></defs>
  <path d="M30 150H290M160 20V280" stroke="#3a526b" strokeDasharray="3 5" fill="none"/>
  <circle cx="160" cy="150" r={product.radiusKm*scale} fill={product.body==="Jupiter"?"#a3724a":"#8c9ba8"} stroke="#dbbd9d" opacity=".85"/>
  <text x="292" y="142" fill="#b4cce2" textAnchor="end" fontSize="10">+X</text><text x="166" y="19" fill="#b4cce2" fontSize="10">+{plane==="xy"?"Y":"Z"}</text>
  <g clipPath={"url(#"+clip+")"}>{segments(rows).map((group,i)=><polyline key={i} points={group.map(r=>x(r.p[0])+","+y(r.p[axis])).join(" ")} stroke="#669dcc" strokeWidth="1.2" fill="none"/>)}
  {rows.map((r,i)=><circle key={i} cx={x(r.p[0])} cy={y(r.p[axis])} r="1.2" fill="#94aac2" opacity=".48"/>)}
  <circle cx={sx} cy={sy} r="5" fill="#e9fff9" stroke="#69e5d2" strokeWidth="2"/>
  {Math.hypot(bx,by)>.001&&<line x1={sx} y1={sy} x2={sx+30*bx} y2={sy-30*by} stroke="#aef9e7" strokeWidth="2.4" markerEnd={"url(#"+marker+")"}/>}</g>
  <text x="12" y="290" fill="#aac1d2" fontSize="10">Equal axis scales · {focus?"near-body view":"full pass"}</text>
 </svg><figcaption>Body-fixed {plane.toUpperCase()} projection · measured points, lines only connect adjacent samples as a visual guide. Arrow shows the selected field direction projected onto these axes, normalized by full |B|; length is not a distance or field strength. Reference circle is not surface topography. {focus?"Outside-view points are clipped.":""}</figcaption></figure>
}
function Graph({rows,selected}:{rows:FieldSample[];selected:FieldSample}){
 const start=rows[0]!.t,stop=rows.at(-1)!.t,x=(t:number)=>40+270*(t-start)/Math.max(1,stop-start);
 const values=rows.map(r=>Math.log10(Math.max(1,measure(r).mag))),lo=Math.min(...values),hi=Math.max(...values),y=(b:number)=>122-95*(Math.log10(Math.max(1,b))-lo)/Math.max(.001,hi-lo);
 return <figure className="flyby-figure flyby-graph"><svg viewBox="0 0 320 150" role="img" aria-label="Measured magnetic field magnitude versus UTC, logarithmic scale, gaps unconnected">
  <path d="M40 27V122H310M40 74H310" fill="none" stroke="#39556d" strokeDasharray="3 4"/>
  <text x="2" y="26" fontSize="9" fill="#b7d4e6">{fmt(10**hi,0)}</text><text x="2" y="126" fontSize="9" fill="#b7d4e6">{fmt(10**lo,0)}</text>
  {rows.slice(1).map((r,i)=>r.t-rows[i]!.t>90000?<rect key={"gap"+i} x={x(rows[i]!.t)} y="20" width={Math.max(2,x(r.t)-x(rows[i]!.t))} height="103" fill="#f4bc62" opacity=".36"/>:null)}
  {segments(rows).map((group,i)=><polyline key={i} points={group.map(r=>x(r.t)+","+y(measure(r).mag)).join(" ")} stroke="#6be5d5" strokeWidth="1.6" fill="none"/>)}
  {rows.map((r,i)=><circle key={i} cx={x(r.t)} cy={y(measure(r).mag)} r=".9" fill="#9aeadd"/>)}
  <path d={`M${x(selected.t)} 19V127`} stroke="#f9cf84" strokeDasharray="3 3"/><circle cx={x(selected.t)} cy={y(measure(selected).mag)} r="3.5" fill="#f9cf84"/>
  <text x="40" y="142" fill="#bdd3e5" fontSize="9">{new Date(start).toISOString().slice(11,16)}</text><text x="310" y="142" fill="#bdd3e5" fontSize="9" textAnchor="end">{new Date(stop).toISOString().slice(11,16)} UTC</text>
 </svg><figcaption>|B| in nT · log scale (values below 1 nT displayed at 1 nT); no interpolated data through gaps. UTC elapsed spacing, not uniform row spacing.</figcaption></figure>
}
export default function FlybyReplay({selection,onSelection,onShare,share}:Props){
 const product=FLYBYS[selection.flyby??"pj46"],[loaded,setLoaded]=useState<{id:FlybyId;rows:FieldSample[]}|null>(null),[error,setError]=useState<string>(""),[plane,setPlane]=useState<"xy"|"xz">("xz"),[retry,setRetry]=useState(0),[focus,setFocus]=useState(true);
 useEffect(()=>{const abort=new AbortController();setLoaded(null);setError("");loadFlyby(product,abort.signal).then(rows=>{if(!abort.signal.aborted)setLoaded({id:product.id,rows})}).catch(()=>{if(!abort.signal.aborted)setError("Archive could not be verified or loaded. No measurements are displayed.")});return()=>abort.abort()},[product,retry]);
 const rows=loaded?.id===product.id?loaded.rows:null;
 const index=rows?flybySample(selection.flybySample??(product.id==="pj46"?255:60),rows.length):0,selected=rows?.[index],m=selected?measure(selected):null;
 const choose=(id:FlybyId)=>onSelection({...selection,flyby:id,flybySample:id==="pj46"?255:60});
 const seek=(i:number)=>onSelection({...selection,flyby:product.id,flybySample:flybySample(i,rows?.length??0)});
 const gaps=rows?rows.slice(1).flatMap((r,i)=>r.t-rows[i]!.t>90000?[{before:rows[i]!.t,after:r.t,seconds:(r.t-rows[i]!.t)/1000}]:[]):[];
 const max=rows?rows.reduce((a,r)=>measure(r).mag>measure(a).mag?r:a):null,min=rows?rows.reduce((a,r)=>measure(r).distance<measure(a).distance?r:a):null;
 return <section className="flyby-replay solar-receipt" aria-label="Juno measured flyby replay">
 <header><small>JUNO MAG · HISTORICAL MEASURED TOTAL FIELD · NO MODEL EVALUATION</small><h2>Flyby recorder</h2><p>Calibrated, one-minute products from NASA PDS; actual spacecraft positions and measured vectors in the named body-fixed frame.</p></header>
 <nav className="flyby-controls" aria-label="Flyby dataset">{Object.values(FLYBYS).map(p=><button key={p.id} type="button" aria-pressed={p.id===product.id} onClick={()=>choose(p.id)}>{p.title}</button>)}</nav>
 <p className="flyby-meta">{product.body} · {product.date} · {product.sensor} · {product.frame} · nT / km</p>
 {error&&<div role="alert"><p>{error}</p><button type="button" onClick={()=>setRetry(v=>v+1)}>Retry archive</button></div>}
 {!rows&&!error&&<p role="status">Verifying local archive…</p>}
 {rows&&selected&&m&&<><div className="flyby-clock"><div><small>UTC SAMPLE {index+1}/{rows.length}</small><strong>{utc(selected.t)}</strong></div><button type="button" onClick={onShare}>Share sample</button></div>{share&&<label className="journey-copy">Shareable flyby<input aria-label="Flyby share link" readOnly value={share} onFocus={e=>e.target.select()}/></label>}
 <div className="flyby-controls"><button type="button" onClick={()=>seek(index-1)} disabled={index===0} aria-label="Previous flyby sample">←</button><label className="flyby-slider"><span>Measured UTC samples</span><input type="range" aria-label="Flyby sample" min={0} max={rows.length-1} value={index} onChange={e=>seek(Number(e.target.value))}/></label><button type="button" onClick={()=>seek(index+1)} disabled={index===rows.length-1} aria-label="Next flyby sample">→</button></div>
 <div className="flyby-stats"><div><small>|B| · measured vector norm</small><strong>{fmt(m.mag,2)} nT</strong></div><div><small>Center distance</small><strong>{fmt(m.distance,2)} km</strong></div><div><small>Measured Bx, By, Bz (nT)</small><strong>{selected.b.map(v=>fmt(v,2)).join(" / ")}</strong></div><div><small>Position X, Y, Z (km)</small><strong>{selected.p.map(v=>fmt(v,0)).join(" / ")}</strong></div></div>
 <div className="flyby-controls" aria-label="Projection"><button type="button" aria-pressed={plane==="xz"} onClick={()=>setPlane("xz")}>Meridional XZ</button><button type="button" aria-pressed={plane==="xy"} onClick={()=>setPlane("xy")}>Equatorial XY</button><button type="button" aria-pressed={focus} onClick={()=>setFocus(v=>!v)}>{focus?"Near-body view":"Full-pass view"}</button><button type="button" onClick={()=>seek(rows.indexOf(min!))}>Closest sample</button><button type="button" onClick={()=>seek(rows.indexOf(max!))}>Largest |B| sample</button></div>
 <div className="flyby-visual"><Track rows={rows} selected={selected} product={product} plane={plane} focus={focus}/><Graph rows={rows} selected={selected}/></div>
 <p className="flyby-meta">{gaps.length?gaps.map(g=>`Gap ${g.seconds.toFixed(3)} s: ${utc(g.before)} → ${utc(g.after)}`).join(" · "):"No interval above 90 s in this downsampled product."} Missing values are not interpolated.</p>
 <p>Extrema are sampled values, not instantaneous peaks. Center distance is not altitude above clouds or topography.</p></>}
 <details><summary>Archive provenance & coordinates</summary><p>{product.scope}</p><p>SHA-256 {product.sha256} · {product.bytes.toLocaleString("en-US")} bytes · source label MD5 {product.md5}. Source: Juno FGM science team / NASA PDS. <a href={product.radiusSource} target="_blank" rel="noreferrer">Reference radius ↗</a> · <a href="https://pds-ppi.igpp.ucla.edu/data/JNO-J-3-FGM-CAL-V1.0/DOCUMENT/VOLSIS.PDF#page=34" target="_blank" rel="noreferrer">Coordinate specification ↗</a> · <a href={product.source} target="_blank" rel="noreferrer">Original calibrated STS ↗</a> · <a href={product.label} target="_blank" rel="noreferrer">Product label ↗</a> · <a href="https://doi.org/10.17189/1519711" target="_blank" rel="noreferrer">Dataset DOI ↗</a></p><p>No SPICE transform or JRM33 evaluation is performed. For Ganymede the field is not separated from the surrounding Jovian field. No Earth NOAA values or atlas epoch are reused for this replay.</p></details>
 </section>
}
