/** NOAA GloTEC numerical model, schema observed in audit run 48706557375.
 * Source times, geographic cell centers and metadata units are validated before display.
 * No assumed semantics for quality_flag or anomaly (not specified in observed metadata). */
export const GLOTEC_BASE="https://services.swpc.noaa.gov";
export const GLOTEC_INDEX=GLOTEC_BASE+"/products/glotec/geojson_2d_urt.json";
export const GLOTEC_INFO="https://www.swpc.noaa.gov/products/glotec";
export const GLOTEC_MAX_AGE=45*60_000; // 10-min cadence plus publication latency; display policy, not NOAA warning
export const TEC_WIDTH=72,TEC_HEIGHT=72;
export interface TecRef{url:string;t:number}
export interface TecCell{lat:number;lon:number;tec:number;hmF2:number|null;nmF2:number|null;quality:number|null}
export interface TecGrid{t:number;url:string;cells:(TecCell|null)[];count:number}
const object=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
const number=(v:unknown,lo:number,hi:number):number|null=>typeof v==="number"&&Number.isFinite(v)&&v>=lo&&v<=hi?v:null;
function utc(v:unknown):number|null{
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(v))return null;
 const t=Date.parse(v);
 return Number.isFinite(t)&&new Date(t).toISOString().replace(".000","")===v?t:null;
}
export function tecRefs(raw:unknown,now:number):TecRef[]{
 if(!Array.isArray(raw))throw Error("Invalid NOAA GloTEC index");
 const refs=new Map<number,TecRef>();
 for(const item of raw){
  const o=object(item),u=o?.["url"],t=utc(o?.["time_tag"]);
  if(typeof u!=="string"||t===null||t>now+60_000)continue;
  const m=/^\/products\/glotec\/geojson_2d_urt\/glotec_icao_(\d{8}T\d{6}Z)\.geojson$/.exec(u);
  if(!m||new Date(t).toISOString().replace(/[-:]/g,"").replace(".000","")!==m[1])continue;
  refs.set(t,{url:GLOTEC_BASE+u,t});
 }
 return [...refs.values()].sort((a,b)=>b.t-a.t);
}
/** Index from exact observed regular center grid: 5° longitude × 2.5° latitude.
 * Fail closed if a future product changes its registration. */
export function tecCellIndex(lat:number,lon:number):number|null{
 const x=(lon+177.5)/5,y=(88.75-lat)/2.5;
 const i=Math.round(x),j=Math.round(y);
 return Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-i)<1e-6&&Math.abs(y-j)<1e-6&&i>=0&&i<TEC_WIDTH&&j>=0&&j<TEC_HEIGHT?j*TEC_WIDTH+i:null;
}
export function parseTec(raw:unknown,ref:TecRef):TecGrid{
 const o=object(raw),variables=object(object(o?.["metadata"])?.["variables"]);
 const t=utc(o?.["time_tag"]);
 if(o?.["type"]!=="FeatureCollection"||o["product"]!=="GloTEC Total Electron Content"||t!==ref.t||!Array.isArray(o["features"])||object(variables?.["tec"])?.["units"]!=="TECU"||object(variables?.["hmF2"])?.["units"]!=="km"||object(variables?.["NmF2"])?.["units"]!=="el/m^3")throw Error("GloTEC metadata/time/units mismatch");
 const cells:(TecCell|null)[]=Array.from({length:TEC_WIDTH*TEC_HEIGHT},()=>null);
 const seen=new Set<number>();
 for(const f of o["features"]){
  const feature=object(f),g=object(feature?.["geometry"]),p=object(feature?.["properties"]);
  if(feature?.["type"]!=="Feature"||g?.["type"]!=="Point"||!Array.isArray(g["coordinates"])||!p)throw Error("Unexpected GloTEC feature schema");
  const lon=number(g["coordinates"][0],-180,180),lat=number(g["coordinates"][1],-90,90);
  if(lat===null||lon===null)throw Error("Invalid GloTEC coordinate");
  const i=tecCellIndex(lat,lon);
  if(i===null||seen.has(i))throw Error("GloTEC grid registration/duplicate mismatch");
  seen.add(i);
  const tec=number(p["tec"],0,300);
  if(tec!==null)cells[i]={lat,lon,tec,hmF2:number(p["hmF2"],200,600),nmF2:number(p["NmF2"],0,1e15),quality:typeof p["quality_flag"]==="number"&&Number.isInteger(p["quality_flag"])?p["quality_flag"]:null};
 }
 const count=cells.filter(Boolean).length;
 if(seen.size!==TEC_WIDTH*TEC_HEIGHT||count===0)throw Error("Unexpected GloTEC grid coverage");
 return {t:ref.t,url:ref.url,cells,count};
}
/** Containing source cell, no interpolation; longitude seam wraps; poles use
 * the terminal row. Missing TEC remains missing. */
export function sampleTec(grid:TecGrid,lat:number,lon:number):TecCell|null{
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
 const x=Math.floor((((lon+180)%360+360)%360)/5);
 const y=Math.min(71,Math.floor((90-lat)/2.5));
 return grid.cells[y*TEC_WIDTH+x]??null;
}
export function gpsL1VerticalDelay(tec:number):number{
 return 40.3*tec*1e16/(1575.42e6)**2;
}
/** Fixed scale 0–100+ TECU. Higher values saturate, numeric inspector retains them. */
export function tecRgb(tec:number):[number,number,number]{
 const s=Math.max(0,Math.min(1,tec/100))*3;
 const colors=[[27,57,140],[20,175,185],[246,210,75],[224,66,48]];
 const i=Math.min(2,Math.floor(s)),f=s-i,a=colors[i]!,b=colors[i+1]!;
 return [Math.round(a[0]!+(b[0]!-a[0]!)*f),Math.round(a[1]!+(b[1]!-a[1]!)*f),Math.round(a[2]!+(b[2]!-a[2]!)*f)];
}


export interface TecSummary {
 areaCoverage:number;
 areaMean:number|null;
 max:TecCell|null;
}
/** Grid cells do not represent equal surface areas: integrate spherical latitude
 * bands, not raw cell counts. Coverage means valid model cells, not observations. */
export function tecSummary(grid:TecGrid):TecSummary{
 let weight=0,total=0,max:TecCell|null=null;
 for(let row=0;row<TEC_HEIGHT;row++){
  const upper=(90-row*2.5)*Math.PI/180,lower=(90-(row+1)*2.5)*Math.PI/180;
  const area=(Math.sin(upper)-Math.sin(lower))/(2*TEC_WIDTH);
  for(let col=0;col<TEC_WIDTH;col++){
   const cell=grid.cells[row*TEC_WIDTH+col];
   if(!cell)continue;
   weight+=area;total+=area*cell.tec;
   if(!max||cell.tec>max.tec)max=cell;
  }
 }
 return {areaCoverage:Math.max(0,Math.min(1,weight)),areaMean:weight>0?total/weight:null,max};
}
