/** Planet metadata and model scope: no Earth-only feed can populate another world. */
import * as A from "astronomy-engine";
export const PLANETS = [
 {id:"Mercury",name:"Mercury",color:"#bdad9a",field:"Intrinsic · weak",detail:"MESSENGER found an offset internal field; surface strength is about one percent of Earth's. The solar wind can interact directly with the surface.",source:"https://science.nasa.gov/mercury/facts/",archive:"https://science.nasa.gov/mission/messenger/"},
 {id:"Venus",name:"Venus",color:"#eac285",field:"Induced",detail:"Solar-wind interaction with the ionosphere creates a draped field. No present Earth-like global dynamo is assumed here.",source:"https://science.nasa.gov/venus/venus-facts/",archive:"https://science.nasa.gov/venus/venus-facts/"},
 {id:"Earth",name:"Earth",color:"#63a9d7",field:"Intrinsic · Earth Now",detail:"Open the existing observatory for Earth-only NOAA measurements, forecasts and magnetic field modeling.",source:"https://www.swpc.noaa.gov/products/real-time-solar-wind",archive:"https://www.swpc.noaa.gov/"},
 {id:"Mars",name:"Mars",color:"#db825b",field:"Crustal + induced",detail:"No global dynamo field today. MGS found strong localized crustal anomalies in the southern highlands; MAVEN samples the interacting solar wind and planetary plasma.",source:"https://science.nasa.gov/mars/facts/",archive:"https://pds-ppi.igpp.ucla.edu/release_data/138/maven.mag.calibrated"},
 {id:"Jupiter",name:"Jupiter",color:"#e5b58a",field:"Intrinsic · complex",detail:"Juno mapped intense localized equatorial radial flux called the Great Blue Spot. It is a magnetic feature, invisible in a natural-color image, not the Great Red Spot.",source:"https://science.nasa.gov/mission/juno/",archive:"https://pds-ppi.igpp.ucla.edu/mission/JUNO/JNO/FGM"},
 {id:"Saturn",name:"Saturn",color:"#edd2a2",field:"Intrinsic",detail:"Cassini observed Saturn's large magnetosphere; its rings and moons interact with this environment. No Cassini magnetic vectors are loaded here yet.",source:"https://science.nasa.gov/saturn/facts/",archive:"https://science.nasa.gov/mission/cassini/spacecraft/cassini-orbiter/magnetospheric-imaging-instrument/"},
 {id:"Uranus",name:"Uranus",color:"#9fdddb",field:"Intrinsic · tilted",detail:"Voyager observations indicate a magnetic axis tilted nearly 60 degrees from the rotation axis and displaced from the center by about one third of the radius.",source:"https://science.nasa.gov/uranus/facts/",archive:"https://science.nasa.gov/uranus/facts/"},
 {id:"Neptune",name:"Neptune",color:"#769de8",field:"Intrinsic · tilted",detail:"Voyager 2 detected a markedly tilted magnetic field. The rotating magnetosphere changes geometry; a centered Earth dipole is not an adequate substitute.",source:"https://science.nasa.gov/neptune/neptune-facts/",archive:"https://science.nasa.gov/missions/voyager-program/voyager-2-detects-intense-radio-emissions/"},
] as const;
export type PlanetId = typeof PLANETS[number]["id"];
export const planetId = (value:string|null|undefined):PlanetId => PLANETS.find(p=>p.id.toLowerCase()===value?.toLowerCase())?.id ?? "Jupiter";
export const PLANET_MAPS = {
 Jupiter:{id:"PIA25035",published:"2021-12-17",kind:"Model based on Juno observations",source:"https://science.nasa.gov/photojournal/mapping-jupiters-great-blue-spot/",image:"https://assets.science.nasa.gov/dynamicimage/assets/science/psd/photojournal/pia/pia25/pia25035/PIA25035.jpg?fit=clip&h=1536&w=1536",credit:"NASA/JPL-Caltech/SwRI/John E. Connerney",retrieved:"2027-01-02",bytes:122569,sha256:"4e4b9441217aaaabf9a6470586a3883e74d0cec36ded963212752cb57bbf068c",dimensions:"1536 × 1196",scope:"Orthographic radial magnetic field map around the Great Blue Spot, compared with zonal wind measurements inferred from tracked atmospheric features. Published map, not current telemetry or a local JRM33 evaluation."},
 Mars:{id:"PIA02819",published:"2001-01-17",kind:"Historical spacecraft-track measurement map",source:"https://science.nasa.gov/photojournal/mars-crustal-magnetic-field-remnants/",image:"https://assets.science.nasa.gov/dynamicimage/assets/science/psd/photojournal/pia/pia02/pia02819/PIA02819.jpg?fit=clip&h=1536&w=1536",credit:"NASA/JPL; MGS Magnetometer Team",retrieved:"2027-01-02",bytes:250481,sha256:"554ceb5a7edf0424785e23a1e527420c679660baa471c1a369a07f8d4944ff70",dimensions:"1536 × 1063",scope:"Radial field from spacecraft tracks below 200 km, plotted over relief; southern highland bands have opposite polarities. Historical map, not a global dipole or a current field."},
} as const;
export const JRM33_PAPER="https://doi.org/10.1029/2021JE007055";
export const HORIZONS="https://ssd.jpl.nasa.gov/horizons/";
export const EPHEMERIS_SOURCE="https://github.com/cosinekitty/astronomy";
export const EPOCH_MIN=Date.UTC(1900,0,1), EPOCH_MAX=Date.UTC(2100,11,31);
export function validPlanetDate(raw:string|null|undefined):string|undefined {
 const day=raw&&/^\d{4}-\d{2}-\d{2}$/.test(raw)?Date.parse(raw+"T00:00:00Z"):NaN;
 return Number.isFinite(day)&&day>=EPOCH_MIN&&day<=EPOCH_MAX&&new Date(day).toISOString().slice(0,10)===raw ? raw??undefined : undefined;
}
export function planetEpoch(raw:string|null|undefined,fallback:number):number {
 const day=validPlanetDate(raw);
 if(day)return Date.parse(day+"T00:00:00Z");
 const t=Number.isFinite(fallback)?Math.min(EPOCH_MAX,Math.max(EPOCH_MIN,fallback)):Date.UTC(2000,0,1);
 return Date.parse(new Date(t).toISOString().slice(0,10)+"T00:00:00Z");
}
/** Local computed heliocentric geometric positions, ecliptic of date, not a spacecraft feed. */
export function planetPositions(epoch:number){
 if(!Number.isFinite(epoch)||epoch<EPOCH_MIN||epoch>EPOCH_MAX)throw new Error("Unsupported epoch");
 return PLANETS.map(p=>{
  const v=A.HelioVector(A.Body[p.id],new Date(epoch)), e=A.Ecliptic(v), au=Math.hypot(v.x,v.y,v.z);
  if(!Number.isFinite(au)||au<=0||!Number.isFinite(e.elon))throw new Error("Unavailable ephemeris");
  // Compress distance for legibility. Angular direction is computed; no trajectory/field lines.
  const r=24+116*Math.log1p(4*au)/Math.log1p(4*32), a=e.elon*Math.PI/180;
  return {...p,au,longitude:e.elon,x:160+r*Math.cos(a),y:160-r*Math.sin(a)};
 });
}
