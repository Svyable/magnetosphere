import type { EPoint } from "./geoelectric";

/** Geographic north/east convention. Angles clockwise from true north.
 * Field components in mV/km; no line length or conductivity inference. */
export function fieldBearing(p: Pick<EPoint,"ex"|"ey">): number | null {
  return Math.hypot(p.ex,p.ey) > 0 ? (Math.atan2(p.ey,p.ex)*180/Math.PI+360)%360 : null;
}
export function alongBearing(p: Pick<EPoint,"ex"|"ey">,bearing:number):number|null {
  if(!Number.isFinite(bearing)||!Number.isFinite(p.ex)||!Number.isFinite(p.ey))return null;
  const a=bearing*Math.PI/180;
  return p.ex*Math.cos(a)+p.ey*Math.sin(a);
}
const rad=Math.PI/180;
export function greatCircleKm(a:{lat:number;lon:number},b:{lat:number;lon:number}):number {
 const dLat=(b.lat-a.lat)*rad,dLon=(b.lon-a.lon)*rad;
 const h=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLon/2)**2;
 return 6371*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
/** Nearest grid point, not interpolated. A half-degree grid's worst center-to-corner
 * distance is about 39 km at the equator. No inference across coverage gaps. */
export function nearestField(points:readonly EPoint[],lat:number,lon:number,maxKm=40):{point:EPoint;distanceKm:number}|null {
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||!Number.isFinite(maxKm)||maxKm<0)return null;
 let result:{point:EPoint;distanceKm:number}|null=null;
 for(const p of points){
  const d=greatCircleKm({lat,lon},p);
  if(d<=maxKm&&(!result||d<result.distanceKm))result={point:p,distanceKm:d};
 }
 return result;
}
/** Right-handed geographic frame expressed in the app's sphere convention:
 * X = equator/Greenwich, Y = north, Z = west. */
export function tangentVector(lat:number,lon:number,north:number,east:number):[number,number,number] {
 const a=lat*rad,b=lon*rad;
 return [-north*Math.sin(a)*Math.cos(b)-east*Math.sin(b),north*Math.cos(a),north*Math.sin(a)*Math.sin(b)-east*Math.cos(b)];
}
/** Stable geographic decimation, not strongest-point sampling. */
export function vectorCells(points:readonly EPoint[],step=2):EPoint[]{
 return points.filter(p=>Math.abs(p.lat/step-Math.round(p.lat/step))<1e-7&&Math.abs(p.lon/step-Math.round(p.lon/step))<1e-7&&p.mag>0);
}
/** Glyph length in Earth radii, fixed logarithmic scale; no physical path length. */
export function glyphLength(mag:number):number {
 return Math.min(.045,.006*Math.log10(1+Math.max(0,mag))*2.5);
}
