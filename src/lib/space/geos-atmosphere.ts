/** Bounded GEOS-FP assimilation archive. Model column optical depth, never surface AQ or measured pixels. */
export const GEOS_LAYERS={
 salt:{variable:"SSEXTTAU",name:"Sea salt",max:.25,colors:["#123844","#4cdde2","#e8ffff"],detail:"Modeled sea-salt column aerosol optical depth."},
 dust:{variable:"DUEXTTAU",name:"Dust",max:1,colors:["#472d3b","#eaa14d","#fff0ba"],detail:"Modeled dust column aerosol optical depth."},
 aerosols:{variable:"TOTEXTTAU",name:"All aerosols",max:1.5,colors:["#301a5e","#df83e5","#ffe6bf"],detail:"Modeled total column aerosol optical depth at 550 nm."},
} as const;
export type GeosLayer=keyof typeof GEOS_LAYERS;
export type GeosFrame={layer:GeosLayer;centerUtc:string;valid:number;min:number;max:number;values:Float32Array};
export type GeosDataset={layer:GeosLayer;source:string;sourceSha256:string;sourceBytes:number;catalogSha256:string;catalogFirst:string;catalogLast:string;sourceIndices:[number,number];retrievedUtc:string;frames:GeosFrame[]};
export const GEOS_W=144,GEOS_H=91,GEOS_ARCHIVE="v1";
export const GEOS_INFO="https://www.nccs.nasa.gov/geos5-forecast/";
export const GEOS_DATA="https://gs6101-gmao.gsfc.nasa.gov/gmao-products/geos-near-real-time-data-products/";
export const GEOS_BASE="https://opendap.nccs.nasa.gov/dods/GEOS-5/fp/0.25_deg/assim/tavg3_2d_aer_Nx";
export const GEOS_INSPIRATION="https://github.com/buschbrian/geos-visualization-background/tree/1f24a230e87b202682360fd1fcf9a5eebc3533ee";
export function geosLayer(raw:string|null|undefined):GeosLayer|undefined{return raw==="salt"||raw==="dust"||raw==="aerosols"?raw:undefined}
export function geosFrameIndex(index:number|undefined,count:number):number{return Math.max(0,Math.min(count-1,index!==undefined&&Number.isSafeInteger(index)?index:count-1))}
export function geosPeriod(centerUtc:string):string{
 const t=Date.parse(centerUtc),a=new Date(t-5400000).toISOString(),b=new Date(t+5400000).toISOString();
 return a.slice(0,16).replace("T"," ")+" → "+b.slice(0,16).replace("T"," ")+" UTC";
}
export function geosAge(centerUtc:string,now:number):"Recent archived field"|"Older archived field"|"Clock mismatch"{
 const age=now-Date.parse(centerUtc);
 return !Number.isFinite(age)||age<0?"Clock mismatch":age>24*3600000?"Older archived field":"Recent archived field";
}
function require(ok:unknown,message:string):asserts ok{if(!ok)throw Error(message)}
function rec(v:unknown):Record<string,unknown>{require(v!==null&&typeof v==="object"&&!Array.isArray(v),"Invalid GEOS object");return v as Record<string,unknown>}
function utc(v:unknown):string{require(typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().replace(".000","")===v,"Invalid UTC");return v}
function hex(v:unknown):string{require(typeof v==="string"&&/^[a-f0-9]{64}$/.test(v),"Invalid hash");return v}
export function parseGeos(raw:unknown,layer:GeosLayer):GeosDataset{
 const x=rec(raw),lat=rec(x["lat"]),lon=rec(x["lon"]),indices=x["sourceIndices"];
 require(x["schema"]===1&&x["layer"]===layer&&x["variable"]===GEOS_LAYERS[layer].variable&&x["collection"]==="tavg3_2d_aer_Nx"&&x["kind"]==="assimilation-model"&&x["units"]==="dimensionless optical depth","GEOS layer/units mismatch");
 require(x["width"]===GEOS_W&&x["height"]===GEOS_H&&lat["origin"]===-90&&lat["step"]===2&&lon["origin"]===-180&&lon["step"]===2.5&&x["encoding"]==="float32-le-base64-south-to-north","GEOS grid/frame mismatch");
 require(Array.isArray(indices)&&indices.length===2&&indices.every(i=>Number.isSafeInteger(i)&&i>=0)&&indices[1]-indices[0]===2,"Invalid source indices");
 const [lo,hi]=indices as [number,number],f0=utc(x["catalogFirst"]),f1=utc(x["catalogLast"]),retrievedUtc=utc(x["retrievedUtc"]);
 require(Date.parse(f0)+hi*10800000===Date.parse(f1)&&Date.parse(f1)<=Date.parse(retrievedUtc),"Invalid catalog time range");
 const source=GEOS_BASE+`.ascii?${GEOS_LAYERS[layer].variable.toLowerCase()}[${lo}:1:${hi}][0:8:720][0:8:1144]`;
 require(x["source"]===source&&typeof x["sourceBytes"]==="number"&&Number.isSafeInteger(x["sourceBytes"])&&x["sourceBytes"]>0&&x["sourceBytes"]<=1800000,"GEOS source mismatch");
 require(Array.isArray(x["frames"])&&x["frames"].length===3,"GEOS frame count");
 const frames=x["frames"].map((f,i)=>{
  const a=rec(f),centerUtc=utc(a["centerUtc"]);
  require(Date.parse(centerUtc)===Date.parse(f0)+(lo+i)*10800000,"GEOS source timestamp mismatch");
  require(typeof a["values"]==="string"&&a["values"].length===Math.ceil(GEOS_W*GEOS_H*4/3)*4,"GEOS value size");
  const bin=atob(a["values"]),bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));
  require(bytes.byteLength===GEOS_W*GEOS_H*4,"GEOS byte size");
  const view=new DataView(bytes.buffer),values=new Float32Array(GEOS_W*GEOS_H);
  let valid=0,min=Infinity,max=-Infinity;
  for(let j=0;j<values.length;j++){const value=view.getFloat32(j*4,true);require(Number.isNaN(value)||(Number.isFinite(value)&&value>=0&&value<=100),"Invalid GEOS value");values[j]=value;if(!Number.isNaN(value)){valid++;min=Math.min(min,value);max=Math.max(max,value)}}
  require(valid===a["valid"]&&valid>=.95*values.length&&max>0&&typeof a["min"]==="number"&&typeof a["max"]==="number"&&Math.abs(a["min"]-min)<=1e-6*Math.max(1,min)&&Math.abs(a["max"]-max)<=1e-6*Math.max(1,max),"GEOS coverage/range mismatch");
  return {layer,centerUtc,valid,min,max,values};
 });
 return {layer,source,sourceBytes:x["sourceBytes"],sourceSha256:hex(x["sourceSha256"]),catalogSha256:hex(x["catalogSha256"]),catalogFirst:f0,catalogLast:f1,sourceIndices:[lo,hi],retrievedUtc,frames};
}
/** Source nodes are south→north and west→east; poles are included. Longitude wraps. */
export function geosSample(frame:GeosFrame,lat:number,lon:number):number|null{
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat< -90||lat>90)return null;
 const y=Math.max(0,Math.min(GEOS_H-1,Math.round((lat+90)/2))),x=((Math.round((lon+180)/2.5)%GEOS_W)+GEOS_W)%GEOS_W;
 const v=frame.values[y*GEOS_W+x];return v!==undefined&&Number.isFinite(v)?v:null;
}
/** Fixed square-root color scale, no field-by-field histogram stretching. */
export function geosColor(layer:GeosLayer,value:number|null):[number,number,number,number]{
 if(value===null||!Number.isFinite(value)||value<0)return [0,0,0,0];
 const q=Math.sqrt(Math.min(1,value/GEOS_LAYERS[layer].max)),s=q*2,i=Math.min(1,Math.floor(s)),f=s-i;
 const decode=(h:string)=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
 const a=decode(GEOS_LAYERS[layer].colors[i]!),b=decode(GEOS_LAYERS[layer].colors[i+1]!);
 return [Math.round(a[0]!+(b[0]!-a[0]!)*f),Math.round(a[1]!+(b[1]!-a[1]!)*f),Math.round(a[2]!+(b[2]!-a[2]!)*f),Math.round(q*200)];
}
/** Equirectangular texture north-first, preserving missing source nodes. */
export function geosPixels(frame:GeosFrame):Uint8ClampedArray{
 const rgba=new Uint8ClampedArray(GEOS_W*GEOS_H*4);
 for(let row=0;row<GEOS_H;row++)for(let col=0;col<GEOS_W;col++){const v=frame.values[(GEOS_H-1-row)*GEOS_W+col];rgba.set(geosColor(frame.layer,v===undefined||Number.isNaN(v)?null:v),(row*GEOS_W+col)*4)}
 return rgba;
}
export const GEOS_SHA:Record<GeosLayer,string>={"salt":"1b1241c4084757964df0eb3be4ebdffd66aa41857557eadf42e30ebb2f51f2bf","dust":"235a856a5ecc97d7246c34b77ccff374242aabf9d471d77d4cef81e5804765b9","aerosols":"e7822bb61f8edb14d886dce3581aca450154567321b48a4eb95b0509bc9c84db"};
const cache=new Map<GeosLayer,Promise<GeosDataset>>();
export function loadGeos(layer:GeosLayer):Promise<GeosDataset>{
 let p=cache.get(layer);
 if(!p){p=(async()=>{const r=await fetch(import.meta.env.BASE_URL+"data/geos/"+GEOS_ARCHIVE+"/"+layer+".json");require(r.ok,"GEOS archive unavailable");
  const bytes=await r.arrayBuffer();require(bytes.byteLength>0&&bytes.byteLength<300000,"GEOS archive too large");
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(v=>v.toString(16).padStart(2,"0")).join("");
  require(hash===GEOS_SHA[layer],"GEOS archive checksum mismatch");
  return parseGeos(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)),layer);
 })();cache.set(layer,p);p.catch(()=>{if(cache.get(layer)===p)cache.delete(layer)});}
 return p;
}
export function retryGeos(layer:GeosLayer){cache.delete(layer);}
