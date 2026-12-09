/** Source image catalog. NOAA's printed model time and legend remain authoritative.
 * An HTTP/image load time is not a scientific validity time. Never infer current
 * data or actual GNSS outages from these images. */
export const IONO_REFRESH_MS = 5 * 60_000;
export const IONO_TIMEOUT_MS = 20_000;
const BASE = "https://services.swpc.noaa.gov/images/";
const DRAP = "https://www.swpc.noaa.gov/products/d-region-absorption-predictions-d-rap";
const TEC = "https://www.swpc.noaa.gov/products/glotec";
export const IONO_MAPS = [
 {id:"tec", title:"Global TEC / GPS L1", url:BASE+"animations/glotec/100asm_urt/latest.png", source:TEC, note:"GloTEC assimilated vertical TEC (TECU) and modeled GPS L1 ionospheric range error; not receiver position error."},
 {id:"tec-pacific", title:"Pacific-centered TEC", url:BASE+"animations/glotec/100asmp_urt/latest.png", source:TEC, note:"Same model product in a Pacific-centered projection. Product time may differ."},
 {id:"anomaly", title:"TEC anomaly", url:BASE+"animations/glotec/anomaly_urt/latest.png", source:TEC, note:"Difference from the 30-day median, not a verified GNSS outage."},
 {id:"coverage", title:"Observation coverage", url:BASE+"animations/glotec/ray_urt/latest.png", source:TEC, note:"Mean F-region observation counts. Where observations are absent, TEC relies on the background model."},
 {id:"drap", title:"Global HF absorption", url:BASE+"d-rap/global.png", source:DRAP, note:"D-RAP modeled highest frequency affected by 1 dB absorption; not a measured radio blackout."},
 {id:"north", title:"North polar absorption", url:BASE+"d-rap/north-pole.png", source:DRAP, note:"D-RAP modeled highest frequency affected by 10 dB absorption, primarily due to solar energetic protons."},
 {id:"south", title:"South polar absorption", url:BASE+"d-rap/south-pole.png", source:DRAP, note:"D-RAP modeled highest frequency affected by 10 dB absorption, primarily due to solar energetic protons."},
] as const;
export type IonoMap = typeof IONO_MAPS[number];
export type IonoMapId = IonoMap["id"];
export function ionoMap(id:string|null):IonoMap {
 return IONO_MAPS.find(m=>m.id===id)??IONO_MAPS[0];
}
export function ionoRequestUrl(map:IonoMap, generation:number):string {
 return map.url+"?refresh="+Math.max(0,Math.floor(generation));
}
export type ImageState = "loading"|"loaded"|"unavailable";
export function settleImage(state:ImageState, result:"loaded"|"unavailable"):ImageState {
 return state==="loading"?result:state;
}
