import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { extra, interval, observations, reading, olympics } from "@/lib/space/impact";
import { arrival, type Passport } from "@/lib/space/event-passport";
import { URLS, getJson, useOvationGrid, useGlotec, useGeoelectricLatest } from "@/lib/space/data";
import { XRAY_URL } from "@/lib/space/xray";
import { GLOTEC_INFO, GLOTEC_MAX_AGE, tecSummary } from "@/lib/space/glotec";
import { efieldStats, EFIELD_INFO_URL } from "@/lib/space/geoelectric";
import { IONO_MAPS, IONO_REFRESH_MS } from "@/lib/space/ionosphere";
import { ProductImage } from "./Ionosphere";
import { StormLab, receipt } from "./StormLab";
import { fmtUtcS } from "./ui";
import "./impact.css";

function useExtra(kind: keyof typeof extra) {
  return useQuery({
    queryKey: ["impact", kind],
    queryFn: async () => observations(kind, await getJson(extra[kind].url)),
    staleTime: 60000,
    refetchInterval: 300000,
    retry: 1,
  });
}

export function EarthImpact({ p, close }: { p: Passport; close: () => void }) {
  const [lab, set] = useState(false);
  return (
    <article className="ep impact">
      <small>EVENT PASSPORT / 02</small>
      <h2>Earth impact</h2>
      <div className="switches">
        <button onClick={close}>← Passport</button>
        <button aria-pressed={!lab} onClick={() => set(false)}>
          Live
        </button>
        <button aria-pressed={lab} onClick={() => set(true)}>
          Storm lab
        </button>
      </div>
      {lab ? <StormLab /> : <Live p={p} />}
    </article>
  );
}
function Live({ p }: { p: Passport }) {
  const pro = useExtra("proton"),
    dst = useExtra("dst"),
    ov = useOvationGrid(true),
    tec = useGlotec(true),
    field = useGeoelectricLatest(true);
  const a = pro.data?.at(-1),
    b = dst.data?.at(-1),
    o = ov.data,
    g = tec.data,
    f = field.data?.map;
  const peak = useMemo(() => (f ? efieldStats(f).max : null), [f]);
  const mean = useMemo(() => (g ? tecSummary(g) : null), [g]);
  const aurora = useMemo(
    () =>
      o?.points.reduce(
        (m, [lon, lat, x]) =>
          Math.abs(lon) <= 180 && Math.abs(lat) <= 90 && x <= 100 ? Math.max(m, x) : m,
        -1,
      ) ?? -1,
    [o],
  );
  const tecPoints = useMemo(
    () => g?.cells.flatMap((c) => (c ? [[c.lon, c.lat, c.tec]] : [])) ?? [],
    [g],
  );
  const groundPoints = useMemo(() => f?.points.map((c) => [c.lon, c.lat, c.mag]) ?? [], [f]);
  const drap = IONO_MAPS.find((m) => m.id === "drap")!;
  const [drapGeneration, setDrapGeneration] = useState(() => Date.now());
  const refreshDrap = () => setDrapGeneration((v) => Math.max(v + 1, Date.now()));
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) setDrapGeneration((v) => Math.max(v + 1, Date.now()));
    }, IONO_REFRESH_MS);
    return () => window.clearInterval(id);
  }, []);
  const now = p.captured,
    eta = arrival(p);
  const rows = [
    {
      title: "Light · GOES X-rays",
      url: XRAY_URL,
      ...reading(
        now,
        p.sun?.t,
        10,
        p.sun?.flux.toExponential(2) + " W/m²",
        p.failed.includes("sun"),
      ),
      note: "Measured here. Light travel is already included.",
    },
    {
      title: "Particles · GOES ≥10 MeV",
      url: extra.proton.url,
      ...reading(now, a?.t, 20, a?.value.toPrecision(3) + " pfu", pro.isError),
      note: "Measured flux. A sample does not establish event onset.",
    },
    {
      title: "Plasma · L1 wind",
      url: URLS.wind,
      ...reading(now, p.wind?.t, 10, p.wind?.v + " km/s", p.failed.includes("wind")),
      note: eta
        ? "Estimated Earth arrival " + fmtUtcS(eta) + " · constant speed, 1.5 million km"
        : "No current transit estimate.",
    },
    {
      title: "Earth · planetary Kp",
      url: URLS.kp,
      ...reading(now, p.kp?.t, 360, "Kp " + p.kp?.kp, p.failed.includes("kp")),
      note: "Ground index · three-hour interval start",
    },
    {
      title: "Earth · Kyoto Dst",
      url: extra.dst.url,
      ...reading(now, b?.t, 180, b?.value + " nT", dst.isError),
      note: "Hourly magnetic disturbance index",
    },
  ];
  const cards = [
    {
      title: "Aurora · OVATION",
      url: URLS.ovation,
      ...reading(
        now,
        o?.observed,
        30,
        aurora >= 0 && o?.forecast && o.forecast >= now ? aurora + "% peak" : "No valid peak",
        ov.isError,
      ),
      note:
        "Global forecast (%) for " +
        fmtUtcS(o?.forecast) +
        ". Input age shown. No sighting data or cloud correction.",
    },
    {
      title: "HF radio · D-RAP",
      url: drap.url,
      t: null,
      value: null,
      status: "Age unknown · see map UTC",
      note: "Global · MHz at 1 dB absorption. Link conditions vary.",
    },
    {
      title: "GNSS · GloTEC",
      url: g?.url ?? GLOTEC_INFO,
      ...reading(
        now,
        g?.t,
        GLOTEC_MAX_AGE / 60000,
        mean?.areaMean != null ? mean.areaMean.toFixed(1) + " TECU mean" : "Unavailable",
        tec.isError,
      ),
      note:
        "Global vertical TEC (TECU) · " +
        (mean ? Math.round(mean.areaCoverage * 100) + "% modeled area" : "coverage unknown") +
        ". Sparse data increase model dependence.",
    },
    {
      title: "Ground · EMTF",
      url: f?.url ?? EFIELD_INFO_URL,
      ...reading(
        now,
        f?.t,
        20,
        peak?.mag.toFixed(1) +
          " mV/km peak · " +
          peak?.lat +
          "°, " +
          peak?.lon +
          "° · nearest station " +
          (peak?.distKm ?? "unknown") +
          " km",
        field.isError,
      ),
      note: "Contiguous US · mV/km. Less reliable far from stations. Validation pending.",
    },
  ];
  const scores = olympics([]);
  return (
    <>
      <small>THREE CLOCKS · {fmtUtcS(now)}</small>
      <p>Latest samples on one UTC axis. No common eruption assumed.</p>
      <div className="axis">
        <span>−6 h</span>
        <span>Now</span>
        <span>+3 h</span>
      </div>
      {rows.map((r, i) => (
        <div className="clock" key={r.title}>
          <a href={r.url}>{r.title} ↗</a> <b>{r.value ?? "—"}</b>
          <div className="rail" aria-hidden>
            {[r.value ? r.t : null, i === 2 ? eta : null].map((t, k) =>
              t && t >= now - 21600000 && t <= now + 10800000 ? (
                <i
                  key={k}
                  style={{ left: (((t - now) / 3600000 + 6) * 100) / 9 + "%" }}
                  className={k ? "estimate" : ""}
                />
              ) : null,
            )}
          </div>
          {fmtUtcS(r.t)} · {r.status}
          <p>{r.note}</p>
        </div>
      ))}
      <small>● SOURCE TIME / ◇ ESTIMATE</small>
      <h3>Earth response</h3>
      <p>
        Four models · independent validity times. No calibrated error bars or local outage
        predictions.
      </p>
      <div className="effects">
        {cards.map((r, i) => (
          <section key={r.title}>
            <a href={r.url}>{r.title} ↗</a>
            <strong>{r.value}</strong>
            {i === 0 && o && r.value?.includes("peak") && (
              <Raster points={o.points} units="%" limit={100} dx={1} dy={1} />
            )}
            {i === 2 && r.value && (
              <Raster points={tecPoints} units="TECU" limit={100} dx={5} dy={2.5} />
            )}
            {i === 3 && r.value && (
              <Raster regional points={groundPoints} units="mV/km" limit={500} dx={0.5} dy={0.5} />
            )}
            {i === 1 && (
              <>
                <ProductImage key={drapGeneration} map={drap} generation={drapGeneration} />
                <button type="button" className="btn" onClick={refreshDrap}>
                  Retry / refresh D-RAP map
                </button>
              </>
            )}
            <div>{r.status}</div>
            {r.t && fmtUtcS(r.t)}
            <p>{r.note}</p>
          </section>
        ))}
      </div>
      <button
        className="btn"
        onClick={() =>
          receipt("impact-" + now, {
            capturedMsUTC: now,
            rows,
            estimatedArrivalMsUTC: eta,
            models: cards,
            warning: "D-RAP image not archived. URLs can change.",
          })
        }
      >
        Save impact JSON
      </button>
      <Calculator />
      <h3>Forecast Olympics</h3>
      <p>
        {scores[0]!.windows} verified windows · fixed vs position-aware. No independent held-out
        arrivals or confirmed negative windows loaded. Misses, false alarms, timing error and
        coverage unscored.
      </p>
    </>
  );
}
function Calculator() {
  const [bounds, set] = useState(["1400000", "1600000", "400", "700"]);
  const r = interval(+bounds[0]!, +bounds[1]!, +bounds[2]!, +bounds[3]!);
  return (
    <section>
      <h3>Transit calculator</h3>
      <p>Hypothetical independent bounds · constant speed. No forecast confidence implied.</p>
      <div className="paired">
        {["Min km", "Max km", "Min km/s", "Max km/s"].map((label, i) => (
          <label key={label}>
            {label}
            <input
              type="number"
              min="0"
              step="any"
              value={bounds[i]}
              onChange={(e) => set(bounds.map((x, j) => (i === j ? e.target.value : x)))}
            />
          </label>
        ))}
      </div>
      <strong aria-live="polite">
        {r
          ? "≈ " + r.earlySeconds.toFixed(2) + " – " + r.lateSeconds.toFixed(2) + " s"
          : "Enter positive ordered bounds"}
      </strong>
      Earliest = min km / max speed. Latest = max km / min speed.
    </section>
  );
}

// A fixed geographic raster. Transparent cells are gaps, never measured zero.
function Raster({
  points,
  regional = false,
  limit,
  units,
  dx,
  dy,
}: {
  points: number[][];
  regional?: boolean;
  limit: number;
  units: string;
  dx: number;
  dy: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const [west, north, sx, sy] = regional
      ? ([-130, 55, 10, 10] as const)
      : ([-180, 90, 2, 2] as const);
    ctx.clearRect(0, 0, 720, 360);
    for (const [x, y, z] of points) {
      if (
        x == null ||
        y == null ||
        z == null ||
        Math.abs(x) > 180 ||
        Math.abs(y) > 90 ||
        z < 0 ||
        !Number.isFinite(z)
      )
        continue;
      const value = Math.min(1, z / limit);
      ctx.fillStyle =
        "rgb(" +
        Math.round(27 + 226 * value) +
        "," +
        Math.round(65 + 159 * value) +
        "," +
        Math.round(105 + 16 * value) +
        ")";
      const left = (x - west - dx / 2) * sx,
        top = (north - y - dy / 2) * sy;
      ctx.fillRect(left, top, dx * sx, dy * sy);
      if (!regional && left < 0) ctx.fillRect(left + 720, top, dx * sx, dy * sy);
    }
  }, [points, regional, dx, dy, limit]);
  return (
    <figure>
      <canvas
        width="720"
        height="360"
        ref={canvas}
        role="img"
        aria-label={units + " model grid, north up. " + (regional ? "Continental US" : "Global")}
      />
      <figcaption>
        0 <span /> ≥{limit} {units} · black = gap
        <br />
        {regional ? "130°W to 58°W · 55°N to 19°N" : "180°W to 180°E · north up"}
      </figcaption>
    </figure>
  );
}
