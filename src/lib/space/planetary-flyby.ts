/** PDS3 Juno FGM source-specific replay. Keep measured PC vectors separate from model fields. */
export type FlybyId="pj46"|"ganymede";
export type Vec3=[number,number,number];
export type FieldSample={t:number;b:Vec3;p:Vec3;range:number};
export type FlybyProduct={id:FlybyId;body:string;title:string;date:string;sensor:string;frame:string;radiusKm:number;radiusSource:string;scope:string;source:string;label:string;file:string;labelFile:string;bytes:number;sha256:string;md5:string;labelBytes:number;labelSha256:string;headerBytes:number;rows:number;first:number;last:number;command:string;sensorToken:string};
export const FLYBYS:Record<FlybyId,FlybyProduct>={
  "pj46": {
    "id": "pj46",
    "body": "Jupiter",
    "title": "Jupiter · PJ46",
    "date": "2022-11-06/07 UTC",
    "sensor": "Outboard FGM",
    "frame": "Jupiter-centered, body-fixed planetocentric (right-handed IAU axes)",
    "radiusKm": 71492,
    "radiusSource": "https://nssdc.gsfc.nasa.gov/planetary/factsheet/jupiterfact.html",
    "scope": "Calibrated outboard FGM, downsampled one minute. Product command -jupiter -pc, ob_b. X lies at IAU prime meridian and Z along rotation axis. The generic J2000 alias in the header does not override the product command and planetocentric label. PJ46 is later than JRM33's fit; no model comparison is performed.",
    "source": "https://pds-ppi.igpp.ucla.edu/data/JNO-J-3-FGM-CAL-V1.0/DATA/JUPITER/PC/PERI-46/fgm_jno_l3_2022310pc_pj46_r60s_v02.sts",
    "label": "https://pds-ppi.igpp.ucla.edu/data/JNO-J-3-FGM-CAL-V1.0/DATA/JUPITER/PC/PERI-46/fgm_jno_l3_2022310pc_pj46_r60s_v02.lbl",
    "file": "fgm_jno_l3_2022310pc_pj46_r60s_v02.sts",
    "labelFile": "fgm_jno_l3_2022310pc_pj46_r60s_v02.lbl",
    "bytes": 93960,
    "sha256": "87a2f17ea8b60ef42123ac6a5af45e590bc25b9dca4f571667673a8532f386f0",
    "md5": "d83f8caf93512e3a7bd0fbc4d60d2c15",
    "labelBytes": 16160,
    "labelSha256": "965e33bea82467fb8a0d6f72f174c2fb2f787e0c2aa7f1f6dc8f513fb66dad40",
    "headerBytes": 9078,
    "rows": 658,
    "first": 1667755304289,
    "last": 1667794827996,
    "command": "-jupiter -pc",
    "sensorToken": "ob_b"
  },
  "ganymede": {
    "id": "ganymede",
    "body": "Ganymede",
    "title": "Ganymede · PJ34",
    "date": "2021-06-07 UTC",
    "sensor": "Inboard FGM",
    "frame": "Ganymede-centered, body-fixed planetocentric (right-handed)",
    "radiusKm": 2631.2,
    "radiusSource": "https://ssd.jpl.nasa.gov/sats/phys_par/",
    "scope": "Calibrated inboard FGM, downsampled one minute, -ganymede -pc, ib_b. Local measured total field, not intrinsic Ganymede-only field. The generic J2000 alias in the header does not override the product command and planetocentric label.",
    "source": "https://pds-ppi.igpp.ucla.edu/data/JNO-J-3-FGM-CAL-V1.0/DATA/JUPITER/PC/PERI-34/fgm_jno_l3_2021158pc_ga_r60s_v02.sts",
    "label": "https://pds-ppi.igpp.ucla.edu/data/JNO-J-3-FGM-CAL-V1.0/DATA/JUPITER/PC/PERI-34/fgm_jno_l3_2021158pc_ga_r60s_v02.lbl",
    "file": "fgm_jno_l3_2021158pc_ga_r60s_v02.sts",
    "labelFile": "fgm_jno_l3_2021158pc_ga_r60s_v02.lbl",
    "bytes": 23566,
    "sha256": "6c65609d5a45cf3d1cac27c8f0c262ccb721663e3e3a7057d663b51691071639",
    "md5": "3d756e801e982a5dd8f299a0b6d9643d",
    "labelBytes": 16000,
    "labelSha256": "0e2497858f6d67f42c0e0ada803b4609484ebb4b735846d0458e68426394d3a4",
    "headerBytes": 8215,
    "rows": 119,
    "first": 1623081397993,
    "last": 1623088478000,
    "command": "-ganymede -pc",
    "sensorToken": "ib_b"
  }
};
export const GAP_MS=90_000;
export function flybyId(raw:string|null|undefined):FlybyId|undefined{return raw==="pj46"||raw==="ganymede"?raw:undefined}
export function flybySample(raw:number|undefined,length:number):number{return Math.max(0,Math.min(length-1,typeof raw==="number"&&Number.isSafeInteger(raw)?raw:0))}
function required(ok:unknown,message:string):asserts ok{if(!ok)throw new Error(message)}
/** Exact ASCII byte offsets from each detached PDS label, no time or coordinate interpolation. */
export function parseFlyby(raw:string,label:string,product:FlybyProduct):FieldSample[]{
 required(raw.length===product.bytes&&label.length===product.labelBytes,"Archive byte length");
 required(!/[^\x00-\x7F]/.test(raw+label),"Non-ASCII archive");
 required(label.includes('DATA_SET_ID')&&label.includes('"JNO-J-3-FGM-CAL-V1.0"')&&label.includes('PRODUCT_VERSION_ID')&&label.includes('"02"'),"Wrong dataset/version");
 const pointer=label.match(/\^TABLE\s*=\s*\("([^"]+)",\s*(\d+)<BYTES>\)/);
 required(pointer?.[1]===product.file&&Number(pointer[2])===product.headerBytes+1,"Wrong table pointer");
 required(Number(label.match(/\bROWS\s*=\s*(\d+)/)?.[1])===product.rows,"Wrong label count");
 required(label.match(/MD5_CHECKSUM\s*=\s*"([a-f0-9]+)"/)?.[1]===product.md5,"Wrong archive checksum label");
 required(label.includes('"'+product.body.toUpperCase()+'"')&&/BX PLANETOCENTRIC/.test(label)&&/BY PLANETOCENTRIC/.test(label)&&/BZ PLANETOCENTRIC/.test(label),"Wrong target/frame");
 required((label.match(/UNIT\s*=\s*"NT"/g)??[]).length===3&&(label.match(/UNIT\s*=\s*"KILOMETERS"/g)??[]).length===3,"Wrong physical units");
 const header=raw.slice(0,product.headerBytes);
 required(header.includes(product.command)&&header.includes(product.sensorToken)&&header.includes("POSN"),"Wrong body or sensor header");
 const lines=raw.slice(product.headerBytes).trim().split(/\r?\n/);
 required(lines.length===product.rows&&lines.length>0,"Wrong data count");
 const rows:FieldSample[]=lines.map((line,i)=>{
  const cols=line.trim().split(/\s+/);
  required(cols.length===14&&cols.every(c=>/^[+-]?\d+(?:\.\d*)?$/.test(c)),"Invalid data row "+i);
  const v=cols.map(Number);
  required(v.every(Number.isFinite),"Nonfinite row");
  const [year,doy,hour,minute,second,msec,dday,bx,by,bz,range,x,y,z]=v as [number,number,number,number,number,number,number,number,number,number,number,number,number,number];
  required([year,doy,hour,minute,second,msec].every(Number.isInteger)&&doy>=1&&doy<=366&&hour>=0&&hour<24&&minute>=0&&minute<60&&second>=0&&second<60&&msec>=0&&msec<1000,"Invalid sample time");
  // Explicit SAMPLE UTC columns are authoritative; six PJ46 rows differ from
  // redundant decimal-day values by >0.0864 s, maximum <1 s. Do not replace UTC.
  const t=Date.UTC(year,0,doy,hour,minute,second,msec);
  required(new Date(t).getUTCFullYear()===year&&Math.abs(dday-(doy+(hour*3600+minute*60+second+msec/1000)/86400))*86400<=1,"Inconsistent UTC and decimal day");
  required(Math.hypot(x,y,z)>0&&Number.isFinite(Math.hypot(bx,by,bz)),"Invalid measured vector/position");
  return {t,b:[bx,by,bz],p:[x,y,z],range};
 });
 required(rows[0]!.t===product.first&&rows.at(-1)!.t===product.last,"Wrong UTC extent");
 required(rows.every((r,i)=>!i||r.t>rows[i-1]!.t),"Non-increasing sample times");
 return rows;
}
export const measure=(sample:FieldSample)=>({mag:Math.hypot(...sample.b),distance:Math.hypot(...sample.p)});
export function segments(rows:FieldSample[]):FieldSample[][]{
 const out:FieldSample[][]=[];
 for(const [i,r] of rows.entries()){if(!i||r.t-rows[i-1]!.t>GAP_MS)out.push([]);out.at(-1)!.push(r)}return out;
}
async function checked(url:string,bytes:number,sha:string,signal?:AbortSignal):Promise<string>{
 const response=await fetch(url,signal?{signal}:{});required(response.ok,"Missing archive");
 const buffer=await response.arrayBuffer();required(buffer.byteLength===bytes,"Archive byte length");
 required(globalThis.crypto?.subtle,"No secure checksum support");
 const actual=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buffer))).map(n=>n.toString(16).padStart(2,"0")).join("");
 required(actual===sha,"Archive checksum mismatch");
 return new TextDecoder("utf-8",{fatal:true}).decode(buffer);
}
/** The browser only loads same-origin, pinned static archive bytes. */
export async function loadFlyby(product:FlybyProduct,signal?:AbortSignal):Promise<FieldSample[]>{
 const prefix=import.meta.env.BASE_URL+"data/planetary/juno/";
 const [raw,label]=await Promise.all([checked(prefix+product.file,product.bytes,product.sha256,signal),checked(prefix+product.labelFile,product.labelBytes,product.labelSha256,signal)]);
 return parseFlyby(raw,label,product);
}
