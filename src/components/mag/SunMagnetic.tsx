import { useMemo, useState } from "react";
import { useSunMagnetic } from "@/lib/space/data";
import {
  currentRegions, daysToWestLimb, diskXY, earthFootpointW, hale, hmiDiskFraction, regionLonAt, solarB0, SUN_URLS,
} from "@/lib/space/sun-mag";
import { fmtAgo, fmtUtc, useNarrow } from "./ui";

const RANK_COLOR = ["#7f8aa3", "#5ff2e0", "#7fb4ff", "#ffb347", "#ff6b6b", "#ff2d55"];
const day = (t: number) => new Date(t).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
const lonLabel = (lonE: number) => (Math.abs(lonE) < 0.5 ? "CM" : `${Math.abs(lonE).toFixed(0)}°${lonE > 0 ? "E" : "W"}`);

/** Lat/lon grid line on the disk as an SVG path (visible part only). */
function gridPath(points: { lat: number; lon: number }[], b0: number, cx: number, cy: number, R: number) {
  let d = "", pen = false;
  for (const p of points) {
    const q = diskXY(p.lat, p.lon, b0);
    if (!q.visible) { pen = false; continue; }
    d += (pen ? "L" : "M") + (cx + q.x * R).toFixed(1) + "," + (cy - q.y * R).toFixed(1); pen = true;
  }
  return d;
}

export default function SunMagnetic({ now, speed }: { now: number; speed: number | null }) {
  const q = useSunMagnetic(true);
  const narrow = useNarrow();
  const [color, setColor] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  const b0 = solarB0(now);
  const foot = speed !== null ? earthFootpointW(speed) : null;
  const cur = useMemo(() => (q.data ? currentRegions(q.data.rows) : null), [q.data]);
  const S = narrow ? 340 : 560, half = S / 2, R = hmiDiskFraction(now) * half;

  const placed = (cur?.regions ?? []).map(r => {
    const lonNow = regionLonAt(r, now);
    const p = diskXY(r.lat, lonNow, b0);
    return { r, lonNow, p, h: hale(r.magClass), nearFoot: foot !== null && Math.abs(-lonNow - foot) <= 20 && p.visible };
  });
  const listAge = cur?.date ? now - cur.date : 0;
  const mostComplex = placed[0];

  return (
    <div className="sunmag">
      <p className="forecast-explain gridgeo-lede">Flares, CMEs and solar energetic particles all start in the Sun's magnetic field. This is that field <strong>right now</strong>: NASA SDO's latest magnetogram (white = field pointing out of the Sun, black = into it), with NOAA's numbered active regions and their <strong>magnetic complexity</strong>, and the spot on the Sun that is magnetically connected to Earth.</p>

      <div className="sunmag-grid">
        <figure className="sunmag-figure">
          <div className="sunmag-disk" style={{ width: S }}>
            {imgOk ? <img src={color ? SUN_URLS.magnetogramColor : SUN_URLS.magnetogram} width={S} height={S} alt="Latest NASA SDO/HMI line-of-sight magnetogram of the Sun" onError={() => setImgOk(false)} crossOrigin={undefined} referrerPolicy="no-referrer" />
              : <div className="sunmag-noimg" role="status">The SDO magnetogram could not be loaded. Region positions are still drawn from NOAA.</div>}
            <svg viewBox={`0 0 ${S} ${S}`} className="sunmag-overlay" role="img" aria-label={`${placed.length} NOAA active regions on the solar disk; Earth's Parker-spiral footpoint ${foot !== null ? foot.toFixed(0) + "° west" : "unavailable"}`}>
              {[-60, -30, 0, 30, 60].map(lat => <path key={"la" + lat} d={gridPath(Array.from({ length: 73 }, (_, i) => ({ lat, lon: -90 + i * 2.5 })), b0, half, half, R)} className={lat === 0 ? "sunmag-eq" : "sunmag-grid-line"} />)}
              {[-60, -30, 0, 30, 60].map(lon => <path key={"lo" + lon} d={gridPath(Array.from({ length: 73 }, (_, i) => ({ lat: -90 + i * 2.5, lon })), b0, half, half, R)} className={lon === 0 ? "sunmag-eq" : "sunmag-grid-line"} />)}
              {foot !== null && <>
                <path d={gridPath(Array.from({ length: 73 }, (_, i) => ({ lat: -90 + i * 2.5, lon: -foot })), b0, half, half, R)} className="sunmag-foot" />
                {(() => { const f = diskXY(b0, -foot, b0); return <g>
                  <circle cx={half + f.x * R} cy={half - f.y * R} r={narrow ? 5 : 7} className="sunmag-foot-dot" />
                  <text x={half + f.x * R + (f.x > 0.3 ? -10 : 10)} y={half - f.y * R + 18} textAnchor={f.x > 0.3 ? "end" : "start"} className="sunmag-foot-label">Earth's footpoint</text>
                </g>; })()}
              </>}
              {placed.map(({ r, p, h }) => p.visible && <g key={r.region}>
                <circle cx={half + p.x * R} cy={half - p.y * R} r={narrow ? 9 : 13 + Math.min(10, (r.area ?? 0) / 40)} fill="none" stroke={RANK_COLOR[h.rank]} strokeWidth={2} />
                <text x={half + p.x * R} y={half - p.y * R - (narrow ? 12 : 18 + Math.min(10, (r.area ?? 0) / 40))} className="sunmag-region-label" textAnchor="middle" fill={RANK_COLOR[h.rank]}>{r.region}</text>
              </g>)}
              <text x={8} y={half} className="sunmag-limb-label">E</text>
              <text x={S - 8} y={half} className="sunmag-limb-label" textAnchor="end">W</text>
              <text x={half} y={14} className="sunmag-limb-label" textAnchor="middle">N</text>
            </svg>
          </div>
          <figcaption>
            <button type="button" className="btn-ghost" aria-pressed={color} onClick={() => setColor(c => !c)}>{color ? "Greyscale magnetogram" : "Colour magnetogram"}</button>
            <span>NASA SDO/HMI latest image (time stamped in the image, refreshed ~15 min) · regions from NOAA's {cur?.date ? day(cur.date) : "—"} list, placed by Carrington longitude for now · grid every 30°, B₀ {b0 >= 0 ? "+" : ""}{b0.toFixed(1)}°</span>
          </figcaption>
        </figure>

        <div className="sunmag-side">
          <div className="forecast-overview sunmag-cards">
            <div><span>Active regions on the disk</span><strong>{cur ? placed.filter(x => x.p.visible).length : "—"}</strong>
              <small>NOAA list for {cur?.date ? day(cur.date) : "—"}{listAge > 36 * 3_600_000 ? " · stale list" : ""}</small></div>
            <div><span>Most complex region</span><strong style={{ color: mostComplex ? RANK_COLOR[mostComplex.h.rank] : undefined }}>{mostComplex ? `${mostComplex.r.region} · ${mostComplex.h.name}` : "None listed"}</strong>
              <small>{mostComplex ? mostComplex.h.plain : "NOAA lists no numbered regions"}</small></div>
            <div><span>Earth's magnetic footpoint</span><strong>{foot !== null ? `~${foot.toFixed(0)}° W` : "Needs live L1 speed"}</strong>
              <small>{foot !== null && speed !== null ? `Parker spiral at the measured ${Math.round(speed)} km/s · regions near it are best placed to send energetic particles to Earth` : "Computed from the measured solar-wind speed"}</small></div>
          </div>
          {q.data?.probs && <>
            <h4 className="ops-sub">NOAA whole-Sun probabilities <span className="prov">official forecast</span></h4>
            <div className="forecast-prob-scroll"><table className="forecast-prob-table">
              <thead><tr><th></th>{q.data.probs.map(d => <th key={d.date}>{day(d.date)}</th>)}</tr></thead>
              <tbody>
                <tr><th>C-class flare</th>{q.data.probs.map(d => <td key={d.date}>{d.c}%</td>)}</tr>
                <tr><th>M-class flare</th>{q.data.probs.map(d => <td key={d.date}>{d.m}%</td>)}</tr>
                <tr><th>X-class flare</th>{q.data.probs.map(d => <td key={d.date}>{d.x}%</td>)}</tr>
                <tr><th>≥10 MeV protons</th>{q.data.probs.map(d => <td key={d.date}>{d.proton}%</td>)}</tr>
              </tbody>
            </table></div>
          </>}
        </div>
      </div>

      <h4 className="ops-sub">NOAA active regions · magnetic classification <span className="prov">observed daily</span></h4>
      {q.isError ? <p className="forecast-empty">NOAA's region list could not be loaded. This says nothing about current solar activity.</p>
        : !cur ? <p className="sunmag-loading" role="status">Loading NOAA active regions…</p>
        : !placed.length ? <p className="ops-clear">NOAA lists no numbered active regions for {cur.date ? day(cur.date) : "the latest day"}.</p>
        : <div className="forecast-prob-scroll"><table className="forecast-prob-table sunmag-table">
          <thead><tr><th>Region</th><th>Position now</th><th>Magnetic class</th><th>Spots / area</th><th>NOAA C / M / X</th><th>Flares in list</th><th>West limb in</th></tr></thead>
          <tbody>{placed.map(({ r, lonNow, h, nearFoot, p }) => {
            const first = r.history[0]!;
            return <tr key={r.region}>
              <th><span className="sunmag-swatch" style={{ background: RANK_COLOR[h.rank] }} /> {r.region}{nearFoot ? <small className="sunmag-near"> · near Earth's footpoint</small> : null}</th>
              <td>{r.lat >= 0 ? "N" : "S"}{Math.abs(r.lat)} {lonLabel(lonNow)}{!p.visible ? " (behind limb)" : ""}<small> · NOAA {r.location}</small></td>
              <td title={h.plain}>{h.name}{r.spotClass ? <small> · {r.spotClass}</small> : null}</td>
              <td>{r.spots ?? "—"} / {r.area !== null ? `${r.area} MSH` : "—"}{r.area !== null && first.area !== null && first !== r ? <small> · {r.area >= first.area ? "+" : ""}{r.area - first.area} since {day(first.date)}</small> : null}</td>
              <td>{r.probC ?? "—"} / {r.probM ?? "—"} / {r.probX ?? "—"}%</td>
              <td>{r.history.reduce((a, d) => a + d.events.c, 0)}C · {r.history.reduce((a, d) => a + d.events.m, 0)}M · {r.history.reduce((a, d) => a + d.events.x, 0)}X</td>
              <td>{p.visible ? `${daysToWestLimb(lonNow).toFixed(1)} d` : "—"}</td>
            </tr>;
          })}</tbody>
        </table></div>}

      <p className="forecast-source-line">
        Regions fetched {q.dataUpdatedAt ? fmtUtc(q.dataUpdatedAt) + ` (${fmtAgo(Math.max(0, now - q.dataUpdatedAt))})` : "—"} ·{" "}
        <a href={SUN_URLS.regionsInfo} target="_blank" rel="noreferrer">NOAA solar region summary ↗</a> · <a href={SUN_URLS.regions} target="_blank" rel="noreferrer">data ↗</a> · <a href={SUN_URLS.sdo} target="_blank" rel="noreferrer">NASA SDO/HMI ↗</a>
      </p>
      <p className="caveat">Magnetogram: courtesy of NASA/SDO and the HMI science team; line-of-sight field, so it weakens toward the limb. Regions: NOAA SWPC's daily summary, placed on the disk from NOAA's Carrington longitudes and the central-meridian longitude for the moment shown (Meeus), so they turn with the Sun (~13.2°/day); the magnetogram itself may be up to ~1 h older, and NOAA's region positions carry ~±2°; MSH = millionths of a solar hemisphere; flare counts cover the days in NOAA's file. Magnetic classes follow the Mount Wilson scheme (α simple → βγδ most flare-productive). The footpoint is the textbook Parker-spiral estimate (Ω·r/v); real magnetic connectivity often differs by tens of degrees. Probabilities are NOAA's, not ours.</p>
    </div>
  );
}
