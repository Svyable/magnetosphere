import { LivePassport } from "./EventPassport";
import Journey, { JourneyModes } from "./Journey";
import {AtmosphereControl,useAtmosphere} from "./AtmosphereControl";
import {GEOS_LAYERS,geosPeriod} from "@/lib/space/geos-atmosphere";
import { journeyMode, readJourneySelection, writeGeosSelection, type JourneyMode } from "@/lib/space/journey";
import { passport } from "@/lib/space/event-passport";
import {useGlotec} from "@/lib/space/data";
import {GLOTEC_MAX_AGE} from "@/lib/space/glotec";
import TecInspector, {TecLegend} from "./TecInspector";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Gallery from "./Gallery";
import FieldExplorer from "./FieldExplorer";
import SolarActivity from "./SolarActivity";
import Guide from "./Guide";
import DataPassport, { type ProvenanceFeed } from "./DataPassport";
import { Overlay } from "./ui";
import { loadPrefs, savePrefs, clearPrefs } from "@/lib/space/prefs";
import { feedDisplay, layerDisplay, overlayCurrent } from "@/lib/space/observatory-ui";
import { SCIENCE_MISSIONS, findMission, matchMission, missionLayers, type ScienceMission } from "@/lib/space/science-missions";
import { FIELD_DETAIL_CHOICES, parseFieldDetail, type FieldDetail } from "@/lib/space/visuals";
import { validateTarget, type Target } from "@/lib/space/explorer";
import { measuredWindCsv } from "@/lib/space/export";
import { useHp30, useKp, useMag, useOvation, useWind, useXray, useKpForecast, useSwpcAlerts, useEnlil, useCmeArchive, useGeoelectricLatest, useGoesMag, useSunMagnetic, URLS } from "@/lib/space/data";
import { currentRegions, hale } from "@/lib/space/sun-mag";
import { cmeState, ensemble } from "@/lib/space/ccmc";
import { outlook as enlilOutlook } from "@/lib/space/enlil";
import { efieldColorT, efieldStats } from "@/lib/space/geoelectric";
import { satStatus } from "@/lib/space/goes-mag";
import OrbitalInspector from "./OrbitalInspector";
import { highestIssuedG, opsStatus } from "@/lib/space/ops";
import { ALERT_STALE_MS, sourceCheck } from "@/lib/space/source-check";
import { forecastPeak, gFromKp } from "@/lib/space/forecast";
import {parseForecastClock,parseForecastHorizon,parseStormTarget,type ForecastHorizon,type ForecastClock} from "@/lib/space/forecast-ux";
import { estimatedArrival, incomingOutlook } from "@/lib/space/incoming";
import type {ScenarioInput} from "@/lib/space/mission-lab";
import { XRAY_URL } from "@/lib/space/xray";
import {
  bzNear, dynamicPressure, freshness, joinL1, kpLabel, laggedSample, propagationSeconds, shue,
  type Freshness, type L1Sample,
} from "@/lib/space/model";
import type { CoreField, LayerKey, Preset } from "./Scene";
import { coeffsAt, decimalYear, geomagneticPole, intensityGrid, IGRF_LAST, IGRF_SV_END, poleMotion } from "@/lib/space/igrf";

const Scene = lazy(() => import("./Scene"));
const TimeAtlas = lazy(() => import("./TimeAtlas"));
const ForecastCenter = lazy(() => import("./ForecastCenter"));
const MissionLab = lazy(() => import("./MissionLab"));
const GridGeo = lazy(() => import("./GridGeo"));
const SunMagnetic = lazy(() => import("./SunMagnetic"));
const Ionosphere = lazy(() => import("./Ionosphere"));

const LAYERS: { key: LayerKey; name: string; kind: string; hint: string }[] = [
  {key:"tec",name:"Ionosphere TEC",kind:"NOAA GloTEC model · TECU",hint:"Vertical column electron content on source geographic cells; fixed 0–100+ TECU color scale, not a 3D electron-density shell."},
  { key: "saa", name: "Field strength · SAA", kind: "IGRF-14 model", hint: "Surface total field intensity. Warm = below 32,000 nT; the South Atlantic Anomaly is the weak-field dent where the inner radiation belt dips closest to Earth." },
  { key: "poles", name: "Magnetic pole drift", kind: "IGRF-14 model", hint: "Dip-pole positions every 5 years since 1900 (dots) and today (white). Blue ring = geomagnetic (dipole) pole." },
  { key: "mp", name: "Magnetopause", kind: "empirical model", hint: "Shue et al. 1998 boundary driven by L1 pressure and Bz. Not directly observed." },
  { key: "bs", name: "Bow shock", kind: "schematic", hint: "Scaled ~1.32 × magnetopause standoff. Shape is illustrative." },
  { key: "fl", name: "Field lines", kind: "illustrative", hint: "Dipole-inspired lines, compressed on the dayside, stretched into the tail lobes." },
  { key: "tail", name: "Plasma sheet", kind: "schematic", hint: "Approximate location of the magnetotail current/plasma sheet." },
  { key: "wind", name: "Solar wind", kind: "L1 speed, visual", hint: "Particle drift speed scales with measured L1 speed; motion is not to scale." },
  { key: "aurora", name: "Aurora (OVATION)", kind: "model forecast", hint: "NOAA OVATION nowcast probabilities. Shown only in LIVE mode." },
  { key: "geo", name: "Geosynchronous orbit", kind: "reference", hint: "6.6 Earth radii; satellites here can be exposed when r0 < 6.6." },
  { key: "goes", name: "GOES at GEO (measured)", kind: "GOES magnetometers", hint: "GOES-18 and GOES-19 at NOAA's listed longitudes, coloured by what their magnetometers measure: inside the magnetosphere, near the boundary, or a possible magnetopause crossing." },
  { key: "efield", name: "Power-grid E-field (US)", kind: "model on measured data", hint: "NOAA/USGS geoelectric field under the contiguous US (EMTF 3D model, mV/km, log colour and sparse north/east vector arrows). Drives induced currents in power lines; not itself an outage." },
  { key: "axes", name: "Axes (GSE-like)", kind: "reference", hint: "+X toward the Sun, +Z north, dusk toward +Y (drawn on screen as depth)." },
  { key: "labels", name: "HUD labels", kind: "display", hint: "Floating labels in the scene." },
];
const DEFAULT_ON = SCIENCE_MISSIONS[0]!.layers;
const LAYER_GROUPS: { name: string; keys: LayerKey[] }[] = [
  { name: "Solar wind & magnetosphere", keys: ["wind", "mp", "bs", "fl", "tail"] },
  { name: "Earth magnetic field & aurora", keys: ["saa", "poles", "aurora"] },
  { name: "Electromagnetic impacts & orbit", keys: ["efield", "goes", "geo", "tec"] },
  { name: "Scene references", keys: ["axes", "labels"] },
];

const fmtUtc = (t: number | null | undefined) => (t ? new Date(t).toISOString().replace("T", " ").slice(0, 16) + " UTC" : "—");
const fmtTime = (t: number) => new Date(t).toISOString().slice(11, 16);
const fmtAgo = (ms: number) => (ms < 90_000 ? `${Math.round(ms / 1000)} s ago` : ms < 5400_000 ? `${Math.round(ms / 60000)} min ago` : `${(ms / 3600_000).toFixed(1)} h ago`);

function StatusDot({ s }: { s: Freshness }) {
  return <span className={`status status-${s}`}>{s}</span>;
}

function Metric({ label, value, unit, src, note }: { label: string; value: string | null; unit?: string | undefined; src: string; note?: string | undefined }) {
  return (
    <div className="metric">
      <div className="metric-head"><span>{label}</span><span className="prov">{src}</span></div>
      <div className="metric-val">{value ?? <span className="na">no valid data</span>}{value && unit && <small>{unit}</small>}</div>
      {note && <div className="metric-note">{note}</div>}
    </div>
  );
}

function Spark({ data, sel, accessor, color, zero }: { data: L1Sample[]; sel: number | null; accessor: (s: L1Sample) => number | null; color: string; zero?: boolean }) {
  const vals = data.map(accessor);
  const nums = vals.filter((v): v is number => v !== null);
  if (nums.length < 2) return null;
  let lo = Math.min(...nums), hi = Math.max(...nums);
  if (zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  const span = hi - lo || 1;
  const W = 1000, H = 40;
  let d = ""; let pen = false;
  vals.forEach((v, i) => {
    if (v === null) { pen = false; return; }
    const x = (i / (vals.length - 1)) * W, y = H - ((v - lo) / span) * H;
    d += `${pen ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`; pen = true;
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="spark" aria-hidden>
      {zero && <line x1="0" x2={W} y1={H - ((0 - lo) / span) * H} y2={H - ((0 - lo) / span) * H} className="spark-zero" />}
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      {sel !== null && <line x1={(sel / (vals.length - 1)) * W} x2={(sel / (vals.length - 1)) * W} y1="0" y2={H} className="spark-cursor" />}
    </svg>
  );
}

export default function MissionApp() {
  const mag = useMag(); const wind = useWind(); const kp = useKp(); const ov = useOvation(); const hp = useHp30(); const xr = useXray(); const kpForecast = useKpForecast(); const swpcAlerts = useSwpcAlerts(); const enlil = useEnlil(); const cmeArchive = useCmeArchive();
  const [now, setNow] = useState(() => Date.now());
  const [initQ] = useState(() => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search));
  const [savedPrefs] = useState(() => loadPrefs());
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>(() => {
    const l = initQ.get("layers");
    const on = l !== null ? l.split(",") : findMission(initQ.get("mission"))?.layers ?? DEFAULT_ON;
    return Object.fromEntries(LAYERS.map((x) => [x.key, on.includes(x.key)])) as Record<LayerKey, boolean>;
  });
  const [preset, setPreset] = useState<Preset>(() => {
    const v = journeyMode(initQ.get("view")) === "earth" ? initQ.get("view") : initQ.get("camera");
    return v === "global" || v === "earth" || v === "tail" || v === "saa" || v === "arctic" || v === "conus" ? v : findMission(initQ.get("mission"))?.camera ?? "earth";
  });
  const [observatoryMode, setObservatoryMode] = useState<JourneyMode>(() => journeyMode(initQ.get("view")));
  const [journeySelection, setJourneySelection] = useState(() => readJourneySelection(initQ));
  const [nonce, setNonce] = useState(0);
  const [cinematic, setCinematic] = useState(() => initQ.get("cine") === "1");
  const [selIdx, setSelIdx] = useState<number | null>(null);
  const [pendingT, setPendingT] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const changeObservatoryMode = (mode: JourneyMode) => {
    if (mode !== "earth") setPlaying(false);
    setObservatoryMode(mode);
  };
  const [drawer, setDrawer] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const [forecastOpen, setForecastOpen] = useState(() => parseForecastHorizon(initQ.get("forecast")) !== null);
  const [missionLabOpen,setMissionLabOpen] = useState(false);
  const [gridOpen,setGridOpen] = useState(false);
  const [orbitalOpen,setOrbitalOpen] = useState(false);
  const [selectedSat,setSelectedSat] = useState(19);
  const [sunOpen,setSunOpen] = useState(false);
  const [tecOpen,setTecOpen]=useState(false);
  const [tecTarget,setTecTarget]=useState({lat:0,lon:0});
  const [tecPicked,setTecPicked]=useState(false);
  const [ionoOpen,setIonoOpen] = useState(() => initQ.get("rfPanel") === "1");
  const [whatIf,setWhatIf] = useState<ScenarioInput|null>(null);
  const [forecastHorizon,setForecastHorizon] = useState<ForecastHorizon>(() => parseForecastHorizon(initQ.get("forecast")) ?? "incoming");
  const [stormFocus,setStormFocus] = useState<number|null>(() => parseStormTarget(initQ.get("storm")));
  const [forecastClock,setForecastClock] = useState<ForecastClock>(() => parseForecastClock(initQ.get("clock")) ?? parseForecastClock(savedPrefs.forecastClock ?? null) ?? "utc");
  const [incomingPreview, setIncomingPreview] = useState<L1Sample | null>(null);
  const [eventOpen, setEventOpen] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  const [fieldTarget, setFieldTarget] = useState<Target | null>(() => {
    const la = initQ.get("lat"), lo = initQ.get("lon");
    if (la === null || lo === null) return null;
    const input = validateTarget(la, lo);
    return input.ok ? input.target : null;
  });
  const [fieldOpen, setFieldOpen] = useState(() => initQ.get("inspect") === "1");
  const [helpOpen, setHelpOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [focus, setFocus] = useState(() => initQ.has("focus") ? initQ.get("focus") === "1" : savedPrefs.focus ?? false);
  const [earthOnly, setEarthOnly] = useState(() => initQ.get("earth") === "1");
  const [coreYear, setCoreYear] = useState<number | null>(() => {
    const text = initQ.get("coreYear");
    if (text === null || text.trim() === "") return null;
    const v = Number(text);
    return Number.isFinite(v) && v >= 1900 && v <= 2030 ? v : null;
  });
  const [osReduced, setOsReduced] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => savedPrefs.reducedMotion ?? false);
  const [lowPower, setLowPower] = useState(() => savedPrefs.lowPower ?? false);
  const [fieldDetail, setFieldDetail] = useState<FieldDetail>(() => parseFieldDetail(initQ.get("detail")) ?? parseFieldDetail(savedPrefs.fieldDetail) ?? "quiet");
  const [toast, setToast] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLElement>(null);

  // Side panels end where the measured timeline begins, whatever its real height.
  useEffect(() => {
    const root = rootRef.current, tl = timelineRef.current;
    if (!root || !tl || typeof ResizeObserver === "undefined") return;
    const sync = () => root.style.setProperty("--tl-h", `${Math.ceil(tl.getBoundingClientRect().height)}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(tl);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setOsReduced(mq.matches);
    const onMq = () => setOsReduced(mq.matches);
    mq.addEventListener("change", onMq);
    if (savedPrefs.lowPower === undefined) setLowPower(window.innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4);
    const t = Number(initQ.get("t")); if (t > 0) setPendingT(t);
    return () => { clearInterval(id); mq.removeEventListener("change", onMq); };
  }, [initQ, savedPrefs]);

  const motionOff = reducedMotion || osReduced;
  const historicCore = coreYear !== null && Math.abs(coreYear - decimalYear(now)) > 0.75;
  const displayedLayers = useMemo(() => {
    if (earthOnly) return Object.fromEntries(Object.keys(layers).map((k) => [k, false])) as Record<LayerKey, boolean>;
    if (historicCore) {
      // A NOAA solar-wind nowcast is not a reconstruction of 1900 space weather.
      const hidden: LayerKey[] = ["mp", "bs", "fl", "tail", "wind", "aurora", "efield", "goes", "tec"];
      return { ...layers, ...Object.fromEntries(hidden.map(k => [k, false])) } as Record<LayerKey, boolean>;
    }
    return layers;
  }, [earthOnly, historicCore, layers]);

  // Save only accessibility/display preferences; shared URLs override them on arrival.
  useEffect(() => { savePrefs({ focus, lowPower, reducedMotion, fieldDetail, forecastClock }); }, [focus, lowPower, reducedMotion, fieldDetail, forecastClock]);

  useEffect(() => {
    document.title = "MAGNETOSPHERE / EARTH NOW · " + (earthOnly ? "Earth only" : preset.toUpperCase()) + " view";
  }, [preset, earthOnly]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        setGalleryOpen(false); setFieldOpen(false); setHelpOpen(false); setTourOpen(false); setDrawer(false); setPassportOpen(false); setTimeOpen(false); setForecastOpen(false); setMissionLabOpen(false); setGridOpen(false); setSunOpen(false); setIonoOpen(false); setOrbitalOpen(false); setTecOpen(false);
        return;
      }
      const t = e.target;
      if (t instanceof HTMLElement && (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable)) return;
      const k = e.key.toLowerCase();
      const views: Record<string, Preset> = { "1": "global", "2": "earth", "3": "tail", "4": "saa", "5": "arctic" };
      if (k === "?" || k === "h") { e.preventDefault(); setHelpOpen((v) => !v); }
      else if (k in views) { setPreset(views[k]!); setNonce((n) => n + 1); }
      else if (k === "l") { setPlaying(false); setSelIdx(null); }
      else if (k === "f") setFocus((v) => !v);
      else if (k === "e") { setEarthOnly((v) => !v); setPreset("earth"); setNonce((n) => n + 1); }
      else if (k === "g") setGalleryOpen(true);
      else if (k === "i") setFieldOpen(true);
      else if (k === "d") setPassportOpen(true);
      else if (k === "t") setTimeOpen(true);
      else if (k === "p") setForecastOpen(true);
      else if (k === "m") setMissionLabOpen(true);
      else if (k === "w") setGridOpen(true);
      else if (k === "s") setSunOpen(true);
      else if (k === "r") setIonoOpen(true);
      else if (k === "v") setFieldDetail((d) => FIELD_DETAIL_CHOICES[(FIELD_DETAIL_CHOICES.indexOf(d) + 1) % FIELD_DETAIL_CHOICES.length]!);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);


  const [core, setCore] = useState<(CoreField & { m1900: number; mNow: number; northSpeed1990: number }) | null>(null);
  useEffect(() => {
    const id = setTimeout(() => {
      const year = coreYear ?? decimalYear(Date.now());
      const c = coeffsAt(year);
      const g = geomagneticPole(c);
      setCore({
        year, grid: intensityGrid(c, 2), north: poleMotion(year, true), south: poleMotion(year, false), geomag: g,
        m1900: geomagneticPole(coeffsAt(1900)).momentNT, mNow: g.momentNT, northSpeed1990: poleMotion(1990, true).speedKmYr,
      });
    }, 50);
    return () => clearTimeout(id);
  }, [coreYear]);

  const all = useMemo(() => joinL1(wind.data ?? [], mag.data ?? []), [wind.data, mag.data]);
  const latestL1 = all.at(-1) ?? null;
  const inbound = useMemo(() => incomingOutlook(all, now), [all,now]);
  const timeline = useMemo(() => {
    const ref = Math.max(now, latestL1?.t ?? 0);
    return all.filter((s) => s.t >= ref - 4 * 3600_000);
  }, [all, now, latestL1]);

  useEffect(() => {
    if (pendingT === null || timeline.length === 0) return;
    let best = 0;
    timeline.forEach((s, i) => { if (Math.abs(s.t - pendingT) < Math.abs(timeline[best]!.t - pendingT)) best = i; });
    setSelIdx(best); setPendingT(null);
  }, [pendingT, timeline]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setSelIdx((i) => {
        const n = (i ?? 0) + 2;
        if (n >= timeline.length - 1) { setPlaying(false); return null; }
        return n;
      });
    }, 110);
    return () => clearInterval(id);
  }, [playing, timeline.length]);

  const live = selIdx === null;
  const sample: L1Sample | null = live ? laggedSample(all, now) : timeline[selIdx] ?? null;
  const notPropagated = live && !sample && !!latestL1;
  const baseline = !sample;
  const bz = sample ? bzNear(all, sample) : null;
  const P = sample ? dynamicPressure(sample.n, sample.v) : null;
  const model = shue(P ?? 2, bz ?? 0);
  const efieldQ = useGeoelectricLatest(true);
  const goesQ = useGoesMag(true);
  const sunQ = useSunMagnetic(true);
  const sunCur = useMemo(() => (sunQ.data ? currentRegions(sunQ.data.rows) : null), [sunQ.data]);
  const sunTop = sunCur?.regions[0] ?? null;
  const efieldStatsNow = efieldQ.data && overlayCurrent(efieldQ.data.map.t, now, 20 * 60_000) ? efieldStats(efieldQ.data.map) : null;
  const efieldPoints = useMemo(() => efieldQ.data ? efieldQ.data.map.points.map(p => [p.lon, p.lat, efieldColorT(p.mag)] as [number, number, number]) : null, [efieldQ.data]);
  const goesStatuses = goesQ.data ? [19, 18].filter(s => goesQ.data!.longitudes.has(s)).map(s => satStatus(goesQ.data!.samples, s, goesQ.data!.longitudes.get(s)!, now)) : [];
  const goesScene = goesStatuses.map(s => ({ sat: s.sat, lonWest: s.lonWest, state: s.state, hp: s.quality === "current" ? s.latest?.hp ?? null : null }));
  const efieldCurrent = overlayCurrent(efieldQ.data?.map.t ?? null, now, 20 * 60_000) && !!efieldPoints?.length;
  // The preview must be a genuine measured L1 sample with matched Bz that has
  // not yet nominally reached Earth. It does NOT replace measured nowcast metrics.
  const activePreview = live && !historicCore && incomingPreview?.bz !== null && incomingPreview !== null &&
    incomingPreview.t <= now + 60_000 && estimatedArrival(incomingPreview) > now &&
    estimatedArrival(incomingPreview) <= now + 130 * 60_000 ? incomingPreview : null;
  const activeWhatIf = live && !historicCore ? whatIf : null;
  const tecQ=useGlotec(layers.tec||tecOpen);
  const tecValid=!!tecQ.data&&overlayCurrent(tecQ.data.t,now,GLOTEC_MAX_AGE);
  const tecVisible=live&&!historicCore&&!activePreview&&!activeWhatIf&&!earthOnly&&tecValid;
  const geosBlocked=!live||historicCore||activePreview||activeWhatIf?"Atmosphere field hidden: historical or scenario clock differs from the archived GEOS field.":null;
  const geos=useAtmosphere(observatoryMode==="earth"&&!geosBlocked?journeySelection.atmosphere:undefined,journeySelection.geosFrame);
  const [geosTarget,setGeosTarget]=useState<{lat:number;lon:number}|null>(null);
  const geosVisible=observatoryMode==="earth"&&!geosBlocked&&geos.frame!==null;
  const scenarioModel = activeWhatIf
    ? shue(activeWhatIf.pressure,activeWhatIf.bz)
    : activePreview
      ? shue(dynamicPressure(activePreview.n, activePreview.v), activePreview.bz!)
      : model;
  const lagS = sample ? propagationSeconds(sample.v) : null;
  const arrival = sample && lagS ? sample.t + lagS * 1000 : null;
  const sceneTime = live ? now : arrival ?? now;
  const arrivalGap = live && arrival ? now - arrival : 0;

  const prev = useMemo(() => {
    if (!sample) return null;
    for (let i = all.length - 1; i >= 0; i--) if (all[i]!.t <= sample.t - 3600_000) return all[i]!;
    return null;
  }, [all, sample]);
  const prevModel = prev ? shue(dynamicPressure(prev.n, prev.v), bzNear(all, prev) ?? 0) : null;

  const st = {
    wind: freshness(wind.data?.at(-1)?.t ?? null, now, 10 * 60_000, wind.isError && !wind.data?.length),
    mag: freshness(mag.data?.at(-1)?.t ?? null, now, 10 * 60_000, mag.isError && !mag.data?.length),
    kp: freshness(kp.data?.at(-1)?.t ?? null, now, 6 * 3600_000, kp.isError && !kp.data?.length),
    ov: freshness(ov.data?.observed ?? null, now, 30 * 60_000, ov.isError && !ov.data),
    hp: freshness(hp.data?.at(-1)?.t ?? null, now, 2 * 3600_000, hp.isError || (hp.isSuccess && !hp.data.length)),
  };
  const kpLatest = kp.data?.at(-1) ?? null;
  const hpLatest = hp.data?.at(-1) ?? null;
  const ovValid = live && st.ov === "live" && ov.data && ov.data.points.length > 0;
  const lastRefresh = Math.max(wind.dataUpdatedAt, mag.dataUpdatedAt, kp.dataUpdatedAt, ov.dataUpdatedAt);
  const peakKpAhead = forecastPeak(kpForecast.data ?? [], now);
  const alertCheck = sourceCheck({ now, hasData: swpcAlerts.data !== undefined,
    successfulAt: swpcAlerts.dataUpdatedAt || null, failedAt: swpcAlerts.errorUpdatedAt || null,
    failed: swpcAlerts.isError, pending: swpcAlerts.isPending, maxAgeMs: ALERT_STALE_MS });
  const projection = alertCheck.state === "current" && swpcAlerts.data ? opsStatus(swpcAlerts.data, now) : null;
  const ops = projection && !projection.ambiguous.length ? projection : null;
  const issuedG = ops ? highestIssuedG(ops, now) : null;
  const leadIssued = ops ? ([...ops.warnings].sort((x, y) => (y.scale ?? "").localeCompare(x.scale ?? ""))[0] ?? ops.watches[0] ?? null) : null;
  const issuedCount = ops ? ops.warnings.length + ops.watches.length : 0;
  const incomingCme = cmeArchive.data ? cmeArchive.data.events.filter(e => cmeState(e, now) === "incoming" && ensemble(e)).sort((x, y) => ensemble(x)!.median - ensemble(y)!.median)[0] ?? null : null;
  const modelCme = enlil.data ? (() => { const o = enlilOutlook(enlil.data.points, now); return o.activeCme ? { now: true, w: o.activeCme } : o.nextCme ? { now: false, w: o.nextCme } : null; })() : null;
  const overall: Freshness = st.wind === "disconnected" && st.mag === "disconnected" ? "disconnected" : st.wind === "live" && st.mag === "live" ? "live" : st.wind === "loading" ? "loading" : "stale";
  const feedLines: ProvenanceFeed[] = [
    { id: "wind", title: "Upstream plasma", producer: "NOAA SWPC RTSW", role: "measurement", url: URLS.wind, observedAt: wind.data?.at(-1)?.t ?? null, browserUpdatedAt: wind.dataUpdatedAt || null, thresholdMinutes: 10, count: wind.data?.length ?? 0, failed: wind.isError, note: "In-situ spacecraft speed & proton density near L1" },
    { id: "mag", title: "Upstream magnetic field", producer: "NOAA SWPC RTSW", role: "measurement", url: URLS.mag, observedAt: mag.data?.at(-1)?.t ?? null, browserUpdatedAt: mag.dataUpdatedAt || null, thresholdMinutes: 10, count: mag.data?.length ?? 0, failed: mag.isError, note: "IMF Bz GSM and total field strength near L1" },
    { id: "kp", title: "Planetary Kp", producer: "NOAA SWPC", role: "index", url: URLS.kp, observedAt: kpLatest?.t ?? null, browserUpdatedAt: kp.dataUpdatedAt || null, thresholdMinutes: 360, count: kp.data?.length ?? 0, failed: kp.isError, note: "Ground-derived 3-hour index; not instantaneous" },
    { id: "hp", title: "Planetary Hp30", producer: "GFZ Potsdam", role: "index", url: "https://kp.gfz.de/en/hp30-hp60", observedAt: hpLatest?.t ?? null, browserUpdatedAt: hp.dataUpdatedAt || null, thresholdMinutes: 120, count: hp.data?.length ?? 0, failed: hp.isError, note: "Ground-derived 30-minute index; browser CORS may block GFZ" },
    { id: "ov", title: "Aurora OVATION", producer: "NOAA SWPC", role: "forecast", url: URLS.ovation, observedAt: ov.data?.observed ?? null, browserUpdatedAt: ov.dataUpdatedAt || null, thresholdMinutes: 30, count: ov.data?.points.length ?? 0, failed: ov.isError, note: "Short-term model, forecast target " + fmtUtc(ov.data?.forecast) },
    { id: "xr", title: "GOES X-ray long band", producer: "NOAA SWPC GOES", role: "measurement", url: XRAY_URL, observedAt: xr.data?.long.at(-1)?.t ?? null, browserUpdatedAt: xr.dataUpdatedAt || null, thresholdMinutes: 10, count: xr.data?.long.length ?? 0, failed: xr.isError, note: "Measured 0.1–0.8 nm solar X-ray flux; flare class is derived" },
  ];
  const requestRefresh = () => {
    // Coalesce explicit refresh with a query already running.
    const options = { cancelRefetch: false };
    void Promise.allSettled([wind.refetch(options), mag.refetch(options), kp.refetch(options), hp.refetch(options), ov.refetch(options), xr.refetch(options), swpcAlerts.refetch(options), kpForecast.refetch(options)]);
  };

  // Share URL sync
  useEffect(() => {
    const q = new URLSearchParams();
    q.set("layers", (Object.keys(layers) as LayerKey[]).filter((k) => layers[k]).join(","));
    q.set("view", observatoryMode === "earth" ? preset : observatoryMode);
    writeGeosSelection(q,journeySelection);
    if (observatoryMode !== "earth") {
      q.set("camera", preset);
      if (journeySelection.event) q.set("journeyEvent", journeySelection.event);
      q.set("journeyStage", String(journeySelection.stage));
      if (observatoryMode==="solar-system") {
        if(journeySelection.planet)q.set("planet",journeySelection.planet.toLowerCase());
        if(journeySelection.planetDate)q.set("planetDate",journeySelection.planetDate);
        if(journeySelection.flyby&&(!journeySelection.planet||journeySelection.planet==="Jupiter")){q.set("flyby",journeySelection.flyby);if(journeySelection.flybySample!==undefined)q.set("flybySample",String(journeySelection.flybySample));}
      }
    }
    if (cinematic) q.set("cine", "1");
    if (focus) q.set("focus", "1");
    if (earthOnly) q.set("earth", "1");
    q.set("detail", fieldDetail);
    if (coreYear !== null) q.set("coreYear", String(coreYear));
    if (fieldTarget) {
      q.set("lat", String(Number(fieldTarget.lat.toFixed(4))));
      q.set("lon", String(Number(fieldTarget.lon.toFixed(4))));
      if (fieldOpen) q.set("inspect", "1");
    }
    if (!live && sample) q.set("t", String(sample.t));
    if (forecastOpen) {
      q.set("forecast",forecastHorizon);
      if (forecastHorizon==="72h" && stormFocus!==null) q.set("storm",String(stormFocus));
    }
    if (forecastClock==="local") q.set("clock","local");
    if (ionoOpen) q.set("rfPanel","1");
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }, [layers, preset, cinematic, focus, earthOnly, fieldDetail, coreYear, fieldTarget, fieldOpen, live, sample, forecastOpen, forecastHorizon, stormFocus, forecastClock, ionoOpen, observatoryMode, journeySelection]);

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2600); };
  const exportPng = useCallback(() => {
    const c = document.querySelector<HTMLCanvasElement>("#scene-wrap canvas");
    if (!c) return flash("Scene not ready");
    try {
      const url = c.toDataURL("image/png");
      if (!url.startsWith("data:image/png;base64,")) throw new Error("Canvas could not be captured");
      const a = document.createElement("a");
      a.href = url;
      a.download = "magnetosphere-" + new Date().toISOString().slice(0, 16).replace(":", "") + "Z.png";
      a.click();
      flash("3D image exported (on-screen HTML labels not included)");
    } catch { flash("PNG export unavailable: scene not ready or graphics restrictions"); }
  }, []);
  const previewIncoming = (next: L1Sample | null) => {
    setIncomingPreview(next);
    if (!next) return;
    // An in-transit Shue model is a scenario, NEVER a live observation.
    setPlaying(false); setSelIdx(null); setCoreYear(null); setEarthOnly(false);
    setPreset("global"); setNonce(n => n + 1);
  };
  const previewWhatIf = (value:ScenarioInput|null) => {
    setWhatIf(value);
    if(!value)return;
    // A hypothetical boundary is not an observed forecast and has no time of arrival.
    setIncomingPreview(null);setPlaying(false);setSelIdx(null);setCoreYear(null);
    setEarthOnly(false);setPreset("global");setNonce(n=>n+1);
  };
  const exportMeasuredCsv = () => {
    if (!timeline.length) { flash("No valid NOAA L1 measurements to export"); return; }
    try {
      const text = measuredWindCsv(timeline);
      const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "magnetosphere-noaa-l1-" + new Date().toISOString().slice(0, 10) + ".csv";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      flash("Measured NOAA upstream samples exported with estimated arrival times");
    } catch { flash("CSV download is unavailable in this browser"); }
  };
  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); flash("View link copied"); } catch { flash(window.location.href); }
  };

  const chooseView = (p: Preset) => { setPreset(p); setNonce((n) => n + 1); };
  const selectedMission = !earthOnly && live && coreYear === null && !activePreview && !activeWhatIf
    ? matchMission(layers, preset) : null;
  const applyMission = (mission: ScienceMission) => {
    // Explicit live workspace action. Never silently mix different product clocks.
    setPlaying(false); setPendingT(null); setSelIdx(null); setCoreYear(null);
    setIncomingPreview(null); setWhatIf(null); setEarthOnly(false);
    setLayers(missionLayers(mission)); chooseView(mission.camera); setIonoOpen(false); setTecOpen(false);
  };
  const pickGoes = (sat: number) => { setSelectedSat(sat); setOrbitalOpen(true); };
  const pickGlobe = (lat: number, lon: number) => { if(geosVisible){setGeosTarget({lat,lon});return;} if(layers.tec&&live&&!historicCore&&!activePreview&&!activeWhatIf&&!earthOnly){setTecTarget({lat,lon});setTecPicked(true);setTecOpen(true);return;} setFieldTarget({ lat, lon }); setFieldOpen(true); };
  const resetPrefs = () => {
    clearPrefs(); setFocus(false); setEarthOnly(false); setReducedMotion(false); setFieldDetail("quiet");
    setLowPower(window.innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4);
    flash("Display preferences reset");
  };

  const changes: string[] = [];
  if (sample && prev && P && prevModel) {
    const dP = ((P - dynamicPressure(prev.n, prev.v)) / dynamicPressure(prev.n, prev.v)) * 100;
    const dr = model.r0 - prevModel.r0;
    changes.push(`Dynamic pressure ${dP >= 0 ? "rose" : "fell"} ${Math.abs(dP).toFixed(0)}% over the past hour, so the modeled dayside boundary ${dr < 0 ? "moved inward" : "moved outward"} by ${Math.abs(dr).toFixed(2)} RE. Higher pressure compresses the magnetosphere.`);
  }
  if (bz !== null) changes.push(bz < -2 ? `Bz is southward (${bz.toFixed(1)} nT): this favors dayside reconnection, letting solar-wind energy couple into the magnetosphere and raising the odds of aurora a while later.` : bz > 2 ? `Bz is northward (${bz.toFixed(1)} nT): dayside reconnection is suppressed, coupling is generally weak.` : `Bz is near zero (${bz.toFixed(1)} nT): weak, variable coupling.`);
  else if (sample) changes.push("Magnetic-field Bz is unavailable for this sample; the Bz term of the model is assumed 0.");
  if (core) changes.push(`Deep inside Earth, the north magnetic pole is drifting ~${core.north.speedKmYr.toFixed(0)} km/yr toward Siberia (vs ~${core.northSpeed1990.toFixed(0)} km/yr in 1990), and the South Atlantic Anomaly keeps the weakest surface field (~${Math.round(core.grid.min.F / 1000)}k nT) — satellites crossing it take more radiation hits. These change over years, not minutes.`);
  if (kpLatest) changes.push(`Latest Kp ${kpLatest.kp.toFixed(2)} (${kpLabel(kpLatest.kp)}) summarizes global geomagnetic disturbance over a 3-hour window — it reacts to, and lags, the solar-wind driving above.`);

  const layerReason = (k: LayerKey): string | null => {
    if(geosVisible&&(k==="tec"||k==="saa"))return "GEOS surface raster active; toggle state preserved";
    if (earthOnly) return "Earth-only view";
    if (historicCore && !displayedLayers[k]) return "historical core clock";
    if (k === "aurora" && (activePreview || activeWhatIf)) return "scenario clock";
    if (k === "aurora" && !ovValid) return live ? "no valid live nowcast" : "historical wind clock";
    if (k === "wind" && activeWhatIf) return "hypothetical scenario";
    if ((k === "efield" || k === "goes") && (!live || historicCore)) return "historical clock";
    if ((k === "efield" || k === "goes") && (activePreview || activeWhatIf)) return "scenario clock";
    if(k==="tec"&&!tecVisible)return "no current numerical model / different clock";
    if (k === "efield" && !efieldCurrent) return "no current geoelectric model";
    if (k === "goes" && !goesScene.length) return "no satellite records";
    return null;
  };

  const Toggle = ({ k }: { k: LayerKey }) => {
    const l = LAYERS.find((x) => x.key === k)!;
    return (
      <button type="button" role="switch" aria-checked={layers[k]} className="layer" title={l.hint}
        onClick={() => setLayers((c) => ({ ...c, [k]: !c[k] }))}>
        <span className="layer-sw" aria-hidden />
        <span className="layer-text"><span>{l.name}</span><em>{layerDisplay(layers[k], k === "mp" && !!(activePreview || activeWhatIf), layerReason(k), l.kind)}</em></span>
      </button>
    );
  };

  // Match the existing Event Passport source validation; no new polling or association.
  const journeySnapshot = passport.safeParse({
    version:1,captured:Math.max(now,xr.dataUpdatedAt,wind.dataUpdatedAt,kp.dataUpdatedAt),
    sun:xr.data?.long.at(-1)??null,wind:wind.data?.at(-1)??null,kp:kp.data?.at(-1)??null,
    score:null,failed:[...(xr.isError?["sun"]:[]),...(wind.isError?["wind"]:[]),...(kp.isError?["kp"]:[])],step:0,
  });

  return (
    <div ref={rootRef} className={"app-root" + (focus ? " focus-mode" : "")}>
      <header className="topbar">
        <div className="brand"><svg className="brand-mark" viewBox="0 0 80 64" width="36" height="29" data-motion={motionOff || lowPower ? "off" : "on"} aria-hidden="true" focusable="false"><rect width="80" height="64" rx="8" fill="#06101d"/><path className="brand-shield" d="M77 8C57 10 42 3 30 3C12 3 3 15 3 32S12 61 30 61C42 61 57 54 77 56" fill="none" stroke="#6e8dff" strokeWidth="2.3" strokeLinecap="round"/><g fill="none" stroke="#61f2dc" strokeWidth="2" strokeLinecap="round"><path className="brand-field-line" d="M30 16C17 8 7 20 7 32S17 56 30 48"/><path className="brand-field-line" d="M30 16C19 12 13 24 13 32S19 52 30 48"/><path className="brand-field-line" d="M30 16C53 4 72 17 72 32S53 60 30 48"/><path className="brand-field-line" d="M30 16C45 8 58 21 58 32S45 56 30 48"/><path className="brand-dipole-trace" pathLength="100" stroke="#e0fff6" strokeWidth="2.4" d="M30 16C17 8 7 20 7 32S17 56 30 48M30 16C53 4 72 17 72 32S53 60 30 48"/></g><circle className="brand-earth" cx="30" cy="32" r="15" fill="#116ca3" stroke="#baf2ff" strokeWidth="1.65"/><g className="brand-continents" fill="#78e2b5"><path d="M17 27L20 21L24 18.7L28 21L26 23.5L27 26.5L23.5 29L21 27Z"/><path d="M25 29.5L29.5 31L31.5 34.7L28.8 38L27.5 44L25.8 38.8L23.6 33Z"/><path d="M33 23L37.5 19.8L42 23.7L39 26.4L35.5 25.4Z"/><path d="M34 27.7L39.4 27.4L43 31.2L40.6 37.8L37.5 40.6L33.7 35.4L32.4 31Z"/></g><path d="M25 19.5Q30 15.2 35 19.5M25 44.5Q30 48.8 35 44.5" fill="none" stroke="#ecfbff" strokeWidth="1.6" strokeLinecap="round"/><circle className="brand-pole" cx="30" cy="16" r="2.6" fill="#f4ffff" stroke="#62f4d7" strokeWidth="1"/><circle className="brand-pole" cx="30" cy="48" r="2.6" fill="#f4ffff" stroke="#62f4d7" strokeWidth="1"/></svg>MAGNETOSPHERE <span>/ EARTH NOW</span></div>
        <div className="topbar-meta">
          <JourneyModes mode={observatoryMode} onMode={changeObservatoryMode}/>
          <button className="btn-ghost forecast-topbar" onClick={() => setEventOpen(true)}>☉ Event Passport</button>
          <span className={live ? "mode mode-live" : "mode mode-hist"}>{live ? "LIVE" : "HISTORICAL"}</span>
          <span title={"Plasma: " + feedDisplay(st.wind, wind.isError) + "; IMF: " + feedDisplay(st.mag, mag.isError)}>L1 feed <StatusDot s={overall} />{(wind.isError || mag.isError) && <small> · refresh failed</small>}</span>
          <span className="hide-sm topbar-refreshed">Refreshed {lastRefresh ? fmtUtc(lastRefresh) : "—"}</span>
          <a className="btn-ghost" href={import.meta.env.BASE_URL+"?broadcast=1"} title="OBS-ready 16:9 always-on space-weather broadcast">◉ Broadcast</a>
          <button className="btn-ghost forecast-topbar" onClick={() => setForecastOpen(true)}>↗ Incoming & future</button>
          <button className="btn-ghost gridgeo-topbar" onClick={() => setGridOpen(true)}>⚡ Grid & GEO</button>
          <button className="btn-ghost sunmag-topbar" onClick={() => setSunOpen(true)}>☉ Sun's field</button>
          <button className="btn-ghost mlab-topbar" onClick={() => setMissionLabOpen(true)}>⌖ Mission Lab</button>
          <button className="btn-ghost" onClick={() => setGalleryOpen(true)}>◉ Eyes on Earth</button>
          <button className="btn-ghost" onClick={() => setFieldOpen(true)}>⌖ Field explorer</button>
          <button className="btn-ghost" onClick={() => setPassportOpen(true)}>▤ Data passport</button>
          <button className="btn-ghost" onClick={() => setTimeOpen(true)}>◷ 4D Time Atlas</button>
          <button className="btn-ghost" onClick={() => setTourOpen(true)}>Explore tour</button>
          <button className="btn-ghost" aria-pressed={focus} onClick={() => setFocus((v) => !v)}>{focus ? "Exit focus" : "Focus"}</button>
          <button className="btn-ghost" onClick={() => setHelpOpen(true)} aria-label="Keyboard shortcuts">?</button>
          <button className="btn-ghost" onClick={() => setDrawer(true)}>Sources & method</button>
        </div>
      </header>

      <main className="stage">
        <div className="canvas-area">
          <Suspense fallback={<div className="loading">Initializing scene…</div>}>
            <Scene obscured={eventOpen || observatoryMode !== "earth"} atmosphere={geosVisible?geos.frame:null} tec={tecVisible?tecQ.data??null:null} efield={live && !historicCore && !activePreview && !activeWhatIf && efieldCurrent ? efieldPoints : null} efieldVectors={live && !historicCore && !activePreview && !activeWhatIf && efieldCurrent ? efieldQ.data?.map.points ?? null : null} goes={live && !historicCore && !activePreview && !activeWhatIf ? goesScene : null} layers={{ ...displayedLayers, tec:displayedLayers.tec&&!geosVisible,saa:displayedLayers.saa&&!geosVisible,mp: activePreview || activeWhatIf ? true : displayedLayers.mp, aurora: displayedLayers.aurora && !!ovValid && !activePreview && !activeWhatIf, wind: displayedLayers.wind && !activeWhatIf }} r0={scenarioModel.r0} alpha={scenarioModel.alpha} speed={activeWhatIf?null:activePreview?.v ?? sample?.v ?? null}
              time={sceneTime} aurora={ovValid ? ov.data!.points : null} preset={preset} presetNonce={nonce} core={core}
              cinematic={cinematic} reducedMotion={motionOff} lowPower={lowPower} fieldDetail={fieldDetail} baseline={baseline && !activePreview && !activeWhatIf} onGlobePick={pickGlobe} onGoesPick={pickGoes} selected={geosVisible?geosTarget:layers.tec&&tecPicked?tecTarget:layers.tec?null:fieldTarget} />
          </Suspense>
          {geosVisible&&geos.frame&&<div className="geos-overlay-note">GEOS-FP · {GEOS_LAYERS[geos.frame.layer].name} · archived model {geosPeriod(geos.frame.centerUtc)} · illumination follows Earth clock separately</div>}
          {leadIssued && (
            <button type="button" className="issued-pill" onClick={() => setForecastOpen(true)} aria-label={"NOAA " + leadIssued.kind + " in effect: " + leadIssued.title + ". Open forecast"}>
              <b>NOAA {leadIssued.kind}{issuedG ? " · " + issuedG : ""}</b> {leadIssued.title.replace(/^Geomagnetic /, "")}{leadIssued.kind === "warning" && leadIssued.validTo ? " · to " + fmtTime(leadIssued.validTo) + " UTC" : ""}
            </button>
          )}
          <div className="scene-banner">
            {activeWhatIf ? <span className="mlab-scenario-banner"><strong>HYPOTHETICAL MODEL · NOT OBSERVED / NOT FORECAST</strong> · chosen P {activeWhatIf.pressure.toFixed(1)} nPa / Bz {activeWhatIf.bz.toFixed(1)} nT · Shue nose {scenarioModel.r0.toFixed(2)} Rₑ <button type="button" className="btn" onClick={() => setWhatIf(null)}>↺ Return observed geometry</button></span>
              : activePreview ? <span className="incoming-preview-banner"><strong>UPSTREAM SCENARIO · NOT YET OBSERVED AT EARTH</strong> · L1 sample {fmtUtc(activePreview.t)} → nominal arrival {fmtUtc(estimatedArrival(activePreview))} · Shue nose {scenarioModel.r0.toFixed(2)} Rₑ · timing uncertain <button type="button" className="btn" onClick={() => setIncomingPreview(null)}>↺ Return live geometry</button></span>
              : earthOnly ? <span>Earth-only geographic view · fixed NASA Blue Marble texture, not a current global satellite photo · click Earth to inspect field</span>
              : historicCore ? <span className="hist">HISTORIC CORE MODEL {coreYear?.toFixed(1)} · IGRF-14 SAA / poles only · present-day NOAA solar-wind geometry hidden (different time clocks)</span> : baseline
              ? <span className="warn">{notPropagated ? "L1 observed, not yet propagated — " : "No live observations — "}geometry is an illustrative baseline (P = 2 nPa, Bz = 0)</span>
              : live
                ? <span>{arrivalGap > 20 * 60_000 ? "STALE model input" : "Estimated Earth arrival"}: L1 sample {fmtUtc(sample!.t)} propagated ~{Math.round(lagS! / 60)} min{bz === null && <b className="warn"> · Bz missing, 0 assumed</b>}{arrivalGap > 20 * 60_000 && <b className="warn"> · data gap, last arrival {fmtAgo(arrivalGap)}</b>}</span>
                : <span className="hist">Historical wind, schematic geometry · L1 obs {fmtUtc(sample!.t)} → est. arrival {fmtUtc(arrival)}</span>}
          </div>
        </div>

        <aside className="panel panel-left" aria-label="Layers and view">
          <h2>Live mission <span className="prov">{selectedMission ? "preset" : "custom / replay"}</span></h2>
          <div className="seg" role="group" aria-label="Scientific live mission presets" style={{flexWrap:"wrap"}}>
            {SCIENCE_MISSIONS.map(m => <button type="button" key={m.id} aria-pressed={selectedMission === m.id}
              title={m.detail + " Returns to the current clock."} onClick={() => applyMission(m)}>{m.title}</button>)}
          </div>
          <p className="detail-hint">{findMission(selectedMission)?.detail ?? "Select a mission to return to current time with its camera and layers. Manual changes remain shareable."}</p>
          <div className="row">
            <button className="btn" onClick={() => setSunOpen(true)}>Solar magnetogram</button>
            <button className="btn" onClick={() => setIonoOpen(true)}>Ionosphere maps</button>
            <button className="btn" onClick={() => setTecOpen(true)}>Inspect numerical TEC</button>
            {layers.tec&&<div><p className="detail-hint">GloTEC · {tecVisible&&tecQ.data?fmtUtc(tecQ.data.t)+(tecQ.isError?" · refresh failed":""):"current overlay unavailable"} · fixed 0–100+ TECU</p><TecLegend/></div>}
            {selectedMission === "geo" ? <button className="btn" onClick={() => setOrbitalOpen(true)}>Inspect GOES instruments</button> : selectedMission === "grid" ? <button className="btn" onClick={() => setGridOpen(true)}>Grid &amp; GEO data</button>
              : selectedMission === "geomagnetic" ? <button className="btn" onClick={() => setFieldOpen(true)}>Inspect field</button>
              : selectedMission === "aurora" ? <button className="btn" onClick={() => setMissionLabOpen(true)}>Local inspector</button>
              : <button className="btn" onClick={() => setForecastOpen(true)}>Upstream forecast</button>}
            {findMission(selectedMission)?.broadcast && <a className="btn" href={import.meta.env.BASE_URL+"?broadcast=1&mission="+selectedMission}>OBS mission</a>}
          </div>
          <h2>Layers</h2>
          <AtmosphereControl selection={journeySelection} onSelection={setJourneySelection} state={geos} blocked={geosBlocked} reduced={motionOff||lowPower} target={geosTarget}/>
          {LAYER_GROUPS.map(group => <section key={group.name} aria-label={group.name}><h3 className="detail-hint">{group.name}</h3><div className="layers">{group.keys.map(k => <Toggle key={k} k={k} />)}</div></section>)}
          <h2>Field-line clarity <span className="prov">illustrative</span></h2>
          <div className="seg field-detail-picker" role="group" aria-label="Schematic field line complexity">
            {FIELD_DETAIL_CHOICES.map((d) => (
              <button key={d} type="button" aria-pressed={fieldDetail === d}
                title={d === "quiet" ? "Minimal schematic field lines for a clear Earth view" : d === "balanced" ? "Readable science geometry with 28 possible paths" : "Original research view with up to 80 illustrative paths"}
                onClick={() => setFieldDetail(d)}>{d === "detailed" ? "Detailed" : d === "balanced" ? "Balanced" : "Quiet"}</button>
            ))}
          </div>
          <p className="detail-hint">Visual complexity only, not magnetic-model accuracy. Press V to cycle.</p>
          <h2>View</h2>
          <div className="seg" role="group" aria-label="Camera preset">
            {(["global", "earth", "tail", "saa", "arctic"] as Preset[]).map((p) => (
              <button key={p} aria-pressed={preset === p} onClick={() => { setPreset(p); setNonce((n) => n + 1); }}>{p}</button>
            ))}
          </div>
          <p className="detail-hint" role="note">
            {preset === "global"
              ? "Global keeps relative sizes: Earth is tiny compared with the ~10 Earth-radius dayside magnetopause. Choose Earth for a close-up."
              : preset === "earth"
                ? "Close-up view of Earth's field and aurora. Choose Global to see the full empirical magnetopause at scale."
                : "Drag to orbit · scroll to zoom · Reset camera restores this view."}
          </p>
          <div className="row">
            <button className="btn" onClick={() => setNonce((n) => n + 1)}>Reset camera</button>
            <button className={"btn" + (earthOnly ? " active" : "")} role="switch" aria-checked={earthOnly} onClick={() => { setEarthOnly((v) => !v); chooseView("earth"); }}>{earthOnly ? "Restore science layers" : "Earth only"}</button>
            <button className="btn" role="switch" aria-checked={cinematic} disabled={motionOff} onClick={() => setCinematic((c) => !c)}>{motionOff ? "Orbit off (reduced motion)" : cinematic ? "Cinematic on" : "Cinematic orbit"}</button>
          </div>
          <div className="row">
            <button className="btn" onClick={exportPng}>Export PNG</button>
            <button className="btn" onClick={share}>Copy view link</button>
            <button className="btn" onClick={() => setGalleryOpen(true)}>Latest Earth photos</button>
            <button className="btn" onClick={() => setFieldOpen(true)}>Inspect any location</button>
          </div>
          <div className="legend">
            <div><i className="sw sw-blue" />Magnetopause (empirical)</div>
            <div><i className="sw sw-orange" />Bow shock & solar wind</div>
            <div><i className="sw sw-cyan" />Closed / open field lines</div>
            <div><i className="sw sw-aurora" />OVATION probability</div>
            <div><i className="sw sw-saa" />Weak field &lt; 32,000 nT (SAA)</div>
            <div><i className="sw sw-cyan" />N / <i className="sw sw-orange sw-short" />S dip-pole path 1900→now</div>
          </div>
          <p className="caveat">Only the boundary size is data-driven. Shapes, field lines and the tail are illustrative; distances in Earth radii (R<sub>E</sub>). Sun position approximate (±1°). Background sky: real stars at true positions from the <a href="https://github.com/astronexus/HYG-Database" target="_blank" rel="noreferrer">HYG Database v4.1</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>), Milky Way glow from its faint-star counts, Moon and planets from <a href="https://github.com/cosinekitty/astronomy" target="_blank" rel="noreferrer">astronomy-engine</a>.</p>
        </aside>

        <aside className="panel panel-right" aria-label="Live metrics">
          <section className="forecast-teaser" aria-label="Published NOAA future predictions">
            <button type="button" className="incoming-teaser" onClick={() => setForecastOpen(true)} aria-label="Open incoming L1 observations and nominal Earth arrival scenarios">
              <span>↘ UPSTREAM TO EARTH</span>
              <strong>{inbound.freshness==="current" && inbound.pulses[0] ? "~"+Math.round(inbound.pulses[0].leadMinutes)+" min" : inbound.freshness==="stale"?"Stale source":"Awaiting L1"}</strong>
              <small>{inbound.freshness==="current" && inbound.pulses[0]
                ? "Measured Bz "+(inbound.pulses[0].sample.bz===null?"unavailable":inbound.pulses[0].sample.bz.toFixed(1)+" nT")+" · nominal arrival"
                : "No verified current inbound sample"}</small>
              <span className="incoming-teaser-cta">Inspect incoming stream ↗</span>
            </button>
            <div className="forecast-teaser-heading"><span>◷ NEXT 72 HOURS</span><span className="prov">NOAA PREDICTION</span></div>
            <div className="forecast-teaser-body">
              <strong>{peakKpAhead ? "Kp " + peakKpAhead.kp.toFixed(2) : kpForecast.isError ? "Unavailable" : "Loading forecast"}</strong>
              <span>{peakKpAhead ? (gFromKp(peakKpAhead.kp) ?? "Below G1") + " · projected peak" : "Future slots only; no invented values"}</span>
            </div>
            <div className={"teaser-issued" + (leadIssued ? " on" : "")} role="status">
              {alertCheck.state === "failed" || alertCheck.state === "unavailable" ? <span>NOAA alerts unavailable · not an all-clear</span>
                : alertCheck.state === "stale" ? <span>NOAA alert check is stale · not an all-clear</span>
                : projection?.ambiguous.length ? <span>NOAA alert revisions conflict · status unverified · not an all-clear</span>
                : !ops ? <span>Checking NOAA-issued watches & warnings…</span>
                : leadIssued ? <span><b>NOAA {leadIssued.kind.toUpperCase()}{issuedG ? " · " + issuedG : ""}</b> {leadIssued.title}{leadIssued.kind === "warning" && leadIssued.validTo ? " · until " + fmtTime(leadIssued.validTo) + " UTC" : ""}{issuedCount > 1 ? ` · +${issuedCount - 1} more` : ""}</span>
                : <span>No current NOAA watch or warning found in fetched feed · not an all-clear{ops.recentAlerts.length ? ` · ${ops.recentAlerts.length} alert${ops.recentAlerts.length > 1 ? "s" : ""} in last 24 h` : ""}</span>}
              <br/><small>Last successful check {fmtUtc(alertCheck.lastSuccessAt)}{alertCheck.state === "failed" && alertCheck.lastAttemptAt ? ` · failed ${fmtUtc(alertCheck.lastAttemptAt)}` : ""}{swpcAlerts.isFetching ? " · checking…" : ""}</small>
            </div>
            {incomingCme && <div className="teaser-model on">
              <span><b>CME ENSEMBLE</b> {ensemble(incomingCme)!.n} method{ensemble(incomingCme)!.n === 1 ? "" : "s"} · median arrival {new Date(ensemble(incomingCme)!.median).toLocaleString("en-US", { timeZone: "UTC", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })} UTC · spread {Math.round((ensemble(incomingCme)!.latest - ensemble(incomingCme)!.earliest) / 3_600_000)} h (NASA CCMC)</span>
            </div>}
            {enlil.data && <div className={"teaser-model" + (modelCme ? " on" : "")}>
              {modelCme ? <span><b>MODEL CME</b> {modelCme.now ? "material at Earth now in WSA–Enlil" : "material reaches Earth ~" + new Date(modelCme.w.start).toLocaleString("en-US", { timeZone: "UTC", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) + " UTC in WSA–Enlil"} · timing uncertain</span>
                : <span>WSA–Enlil: no CME material reaches Earth in the current model run</span>}
            </div>}
            <button type="button" className="btn forecast-teaser-cta" onClick={() => setForecastOpen(true)}>See predictions →</button>
          </section>
          <button type="button" className="gridgeo-teaser" onClick={() => setGridOpen(true)} aria-label="Open power-grid geoelectric field and GOES geosynchronous magnetometers">
            <span>⚡ GRID & GEO · NOAA/USGS</span>
            <strong>{efieldStatsNow ? (efieldStatsNow.max.mag >= 1000 ? (efieldStatsNow.max.mag / 1000).toFixed(2) + " V/km" : Math.round(efieldStatsNow.max.mag) + " mV/km") : efieldQ.isError || efieldQ.data ? "Unavailable / stale" : "Loading"}</strong>
            <small>{efieldStatsNow ? `Strongest US grid E-field · ${Math.abs(efieldStatsNow.max.lat).toFixed(1)}°N ${Math.abs(efieldStatsNow.max.lon).toFixed(1)}°W` : "Geoelectric field under the power grid"}{goesStatuses.length ? " · " + goesStatuses.map(s => `GOES-${s.sat} ${s.state === "inside" ? "inside" : s.state.replace("-", " ")}`).join(", ") : ""}</small>
            <span className="incoming-teaser-cta">See the hidden instruments ↗</span>
          </button>
          <button type="button" className="gridgeo-teaser sunmag-teaser" onClick={() => setSunOpen(true)} aria-label="Open the Sun's magnetic field now: SDO magnetogram and NOAA active regions">
            <span>☉ SUN'S MAGNETIC FIELD · NASA SDO / NOAA</span>
            <strong>{sunTop ? `AR ${sunTop.region} · ${hale(sunTop.magClass).name}` : sunQ.isError ? "Unavailable" : sunCur ? "No numbered regions" : "Loading"}</strong>
            <small>{sunCur ? `${sunCur.regions.length} active region${sunCur.regions.length === 1 ? "" : "s"} listed${sunQ.data?.probs?.[0] ? ` · NOAA X-flare chance today ${sunQ.data.probs[0].x}%` : ""}` : "Magnetogram, active-region complexity and Earth's footpoint"}</small>
            <span className="incoming-teaser-cta">See where flares come from ↗</span>
          </button>
          <h2>Solar wind at L1 <StatusDot s={st.wind} /></h2>
          <p className="sub">{sample ? `Sample ${fmtUtc(sample.t)} · ${sample.windSource ?? "?"} plasma / ${sample.magSource ?? "?"} mag` : "Awaiting valid propagated sample"}</p>
          <div className="metrics">
            <Metric label="Speed" value={sample ? sample.v.toFixed(0) : null} unit="km/s" src="L1 in-situ" />
            <Metric label="Density" value={sample ? sample.n.toFixed(2) : null} unit="cm⁻³" src="L1 in-situ" />
            <Metric label="Bz (GSM)" value={bz !== null ? bz.toFixed(1) : null} unit="nT" src="L1 in-situ" note={bz !== null ? (bz < 0 ? "southward" : "northward") : undefined} />
            <Metric label="Bt" value={sample?.bt != null ? sample.bt.toFixed(1) : null} unit="nT" src="L1 in-situ" />
            <Metric label="Dyn. pressure" value={P ? P.toFixed(2) : null} unit="nPa" src="derived" />
            <Metric label="L1→Earth lag" value={lagS ? (lagS / 60).toFixed(0) : null} unit="min" src="estimate" note="1.5×10⁶ km ÷ speed" />
          </div>
          <h2>Magnetopause <span className="prov">empirical · Shue 1998</span></h2>
          <div className="metrics">
            <Metric label="Standoff r₀" value={baseline ? null : model.r0.toFixed(2)} unit="R_E" src="model" note={!baseline && model.r0 < 6.6 ? "inside GEO orbit!" : baseline ? "baseline shown" : undefined} />
            <Metric label="Flaring α" value={baseline ? null : model.alpha.toFixed(3)} src="model" note={sample && bz === null ? "Bz absent: boundary assumes 0 nT" : undefined} />
          </div>
          <h2>Core field <span className="prov">IGRF-14 model</span></h2>
          <button className="btn full-inspector" onClick={() => setTimeOpen(true)}>◷ Scrub 1900–2030 core field · explore 500 Myr</button>
          {core ? (
            <>
              <p className="sub">Epoch {core.year.toFixed(2)}{core.year > IGRF_LAST ? ` · extrapolated with official secular variation (valid to ${IGRF_SV_END})` : ""}</p>
              <div className="metrics">
                <Metric label="N dip pole speed" value={core.north.speedKmYr.toFixed(1)} unit="km/yr" src="model" note={`${core.north.now.lat.toFixed(2)}°N ${Math.abs(core.north.now.lon).toFixed(1)}°${core.north.now.lon >= 0 ? "E" : "W"} · heading ${Math.round(core.north.bearing)}°`} />
                <Metric label="S dip pole speed" value={core.south.speedKmYr.toFixed(1)} unit="km/yr" src="model" note={`${Math.abs(core.south.now.lat).toFixed(2)}°S ${Math.abs(core.south.now.lon).toFixed(1)}°${core.south.now.lon >= 0 ? "E" : "W"} · heading ${Math.round(core.south.bearing)}°`} />
                <Metric label="SAA minimum" value={Math.round(core.grid.min.F).toLocaleString("en-US")} unit="nT" src="model" note={`near ${Math.abs(core.grid.min.lat)}°S ${Math.abs(core.grid.min.lon)}°W (2° grid)`} />
                <Metric label="Surface < 32k nT" value={(core.grid.lowFraction * 100).toFixed(1)} unit="%" src="model" note="weak-field area" />
                <Metric label="Dipole since 1900" value={(((core.mNow - core.m1900) / core.m1900) * 100).toFixed(1)} unit="%" src="model" note="change in dipole strength" />
                <Metric label="N pole speed 1990" value={core.northSpeed1990.toFixed(1)} unit="km/yr" src="model" note="for comparison" />
              </div>
            </>
          ) : <p className="sub">Computing field model…</p>}
          <button className="btn full-inspector" onClick={() => { if (core) setFieldTarget({ lat: core.grid.min.lat, lon: core.grid.min.lon }); setFieldOpen(true); }}>Inspect the SAA minimum & surface field</button>
          <h2>Geomagnetic activity</h2>
          <div className="metrics">
            <Metric label={`Kp`} value={kpLatest ? kpLatest.kp.toFixed(2) : null} src="NOAA Kp" note={kpLatest ? `${kpLabel(kpLatest.kp)} · ${fmtUtc(kpLatest.t)}` : st.kp === "disconnected" ? "unavailable" : undefined} />
            <Metric label="Hp30" value={hpLatest ? hpLatest.hp.toFixed(2) : null} src="GFZ Hp30" note={hpLatest ? fmtUtc(hpLatest.t) : hp.isError ? "GFZ unavailable from browser (CORS/network)" : undefined} />
          </div>
          <h2>Aurora <span className="prov">OVATION model</span> <StatusDot s={st.ov} /></h2>
          <p className="sub">{ov.data ? `Obs. input ${fmtUtc(ov.data.observed)} · forecast for ${fmtUtc(ov.data.forecast)}` : "No nowcast available"}{!live && " · hidden in historical mode (no OVATION archive)"}</p>

          <SolarActivity now={now} />
          <h2>What changed</h2>
          <ul className="changes">{changes.length ? changes.map((c, i) => <li key={i}>{c}</li>) : <li>Waiting for valid measurements.</li>}</ul>
          <details className="tip">
            <summary>Uncertainty & causality</summary>
            <p>L1 is ~1.5 million km upstream; structures may evolve or miss Earth. The lag uses a flat-delay estimate (±10–20 min typical). Shue boundary is a statistical fit, accurate to ~1 R<sub>E</sub>. Kp is a 3-hour ground index: a high value is a consequence of earlier driving, not a cause. OVATION is a model forecast, not an observation.</p>
          </details>
        </aside>

        <section ref={timelineRef} className="timeline" aria-label="Measured timeline">
          <div className="tl-controls">
            <button className="btn" onClick={() => { if (playing) setPlaying(false); else { if (selIdx === null || selIdx >= timeline.length - 2) setSelIdx(0); setPlaying(true); } }} disabled={timeline.length < 2} aria-label={playing ? "Pause" : "Play"}>{playing ? "❚❚ Pause" : "▶ Play"}</button>
            <button className={live ? "btn btn-live on" : "btn btn-live"} onClick={() => { setPlaying(false); setSelIdx(null); }}>● LIVE</button>
            <button className="btn" disabled={!timeline.length} onClick={exportMeasuredCsv} title="Download observed NOAA L1 measurements and separately labeled estimated Earth arrival UTC">↓ CSV</button>
            <div className="tl-stamp">{live ? (sample ? `Earth arrival of L1 obs ${fmtTime(sample.t)} UTC` : "Live") : sample ? `L1 observation ${fmtUtc(sample.t)}` : ""}</div>
          </div>
          <div className="tl-track">
            <div className="spark-wrap"><span className="spark-lab">Bz</span><Spark data={timeline} sel={selIdx} accessor={(s) => s.bz} color="var(--cyan)" zero /></div>
            <div className="spark-wrap"><span className="spark-lab">V</span><Spark data={timeline} sel={selIdx} accessor={(s) => s.v} color="var(--sun)" /></div>
            <div className="spark-wrap"><span className="spark-lab">N</span><Spark data={timeline} sel={selIdx} accessor={(s) => s.n} color="var(--aurora)" /></div>
            <div className="spark-wrap"><span className="spark-lab">P</span><Spark data={timeline} sel={selIdx} accessor={(s) => dynamicPressure(s.n, s.v)} color="var(--field)" /></div>
            <input type="range" min={0} max={Math.max(timeline.length - 1, 0)} value={selIdx ?? Math.max(timeline.length - 1, 0)} disabled={timeline.length < 2}
              aria-label="Select measured L1 sample" aria-valuetext={sample ? fmtUtc(sample.t) : "live"}
              onChange={(e) => { setPlaying(false); setSelIdx(Number(e.target.value)); }} />
            <div className="tl-axis"><span>{timeline[0] ? fmtTime(timeline[0].t) : "—"} UTC</span><span>{timeline.length} measured samples · last 4 h · NOAA RTSW 1-min</span><span>{timeline.at(-1) ? fmtTime(timeline.at(-1)!.t) : "—"}</span></div>
          </div>
        </section>
      </main>

      {toast && <div className="toast" role="status">{toast}</div>}
      {galleryOpen && <Gallery onClose={() => setGalleryOpen(false)} now={now} />}
      {timeOpen && <Suspense fallback={<div className="loading" role="status">Loading temporal evidence…</div>}><TimeAtlas onClose={() => setTimeOpen(false)} coreYear={coreYear} onYear={setCoreYear}/></Suspense>}
      {orbitalOpen && <Overlay title="Orbital instrument inspector" onClose={() => setOrbitalOpen(false)} wide>
        <OrbitalInspector statuses={goesStatuses} selected={selectedSat} onSelect={setSelectedSat} failed={goesQ.isError} partial={!!goesQ.data?.partial} />
      </Overlay>}
      {gridOpen && <Overlay title="Grid & GEO · hidden instruments" onClose={() => setGridOpen(false)} wide>
        <Suspense fallback={<p role="status">Loading NOAA geoelectric and GOES data…</p>}>
          <GridGeo now={now} r0={live && !historicCore && P !== null && bz !== null ? model.r0 : null}
            onShowGrid={() => { setLayers(l => ({ ...l, efield: true, goes: true, saa: false })); setEarthOnly(false); setPreset("conus"); setNonce(n => n + 1); setGridOpen(false); }}
            onShowGoes={() => { setLayers(l => ({ ...l, goes: true, geo: true, labels: true })); setEarthOnly(false); setPreset("global"); setNonce(n => n + 1); setGridOpen(false); }} />
        </Suspense>
      </Overlay>}
      {tecOpen&&<Overlay title="Numerical ionosphere inspector" onClose={()=>setTecOpen(false)} wide><TecInspector grid={tecValid?tecQ.data??null:null} failed={tecQ.isError} target={tecTarget} onTarget={target=>{setTecTarget(target);setTecPicked(true);}}/></Overlay>}
      {ionoOpen && <Overlay title="Ionosphere & RF · NOAA model products" onClose={() => setIonoOpen(false)} wide>
        <Suspense fallback={<p role="status">Loading ionosphere viewer…</p>}><Ionosphere /></Suspense>
      </Overlay>}
      {sunOpen && <Overlay title="The Sun's magnetic field · now" onClose={() => setSunOpen(false)} wide>
        <Suspense fallback={<p role="status">Loading SDO magnetogram and NOAA active regions…</p>}>
          <SunMagnetic now={now} speed={live && st.wind === "live" && sample ? sample.v : null} />
        </Suspense>
      </Overlay>}
      {missionLabOpen && <Overlay title="Earth Mission Lab" onClose={() => setMissionLabOpen(false)} wide>
        <Suspense fallback={<p role="status">Loading mission utilities…</p>}>
          <MissionLab now={now} onClose={() => setMissionLabOpen(false)} site={fieldTarget} onSite={setFieldTarget}
            onFieldExplorer={() => {setMissionLabOpen(false);setFieldOpen(true);}}
            samples={all}
            actual={live && !historicCore && P!==null && bz!==null && arrivalGap<=20*60_000 && st.mag==="live" && st.wind==="live" ? {pressure:P,bz}:null}
            onScenario={previewWhatIf} scenario={activeWhatIf}
            kp={kpLatest} forecast={kpForecast.data??[]} forecastFetchedAt={kpForecast.dataUpdatedAt}
            ovationTarget={ov.data?.forecast??null}/>
        </Suspense>
      </Overlay>}
      {forecastOpen && <Suspense fallback={<div className="loading" role="status">Loading NOAA predictions…</div>}><ForecastCenter now={now} data={kpForecast.data} fetchedAt={kpForecast.dataUpdatedAt} loading={kpForecast.isPending} error={kpForecast.isError} ovation={ov.data?.observed != null && ov.data.forecast != null ? {observed:ov.data.observed, forecast:ov.data.forecast} : null} onClose={() => setForecastOpen(false)} onRefresh={requestRefresh} incomingSamples={all} previewedAt={activePreview?.t ?? null} onPreview={previewIncoming}
      horizon={forecastHorizon} onHorizon={setForecastHorizon} clock={forecastClock} onClock={setForecastClock}
      selectedStorm={stormFocus} onSelectedStorm={setStormFocus}/></Suspense>}
      {observatoryMode !== "earth" && <Journey mode={observatoryMode} onMode={changeObservatoryMode} selection={journeySelection} onSelection={setJourneySelection} snapshot={journeySnapshot.success ? journeySnapshot.data : null} reducedMotion={motionOff || lowPower} archive={cmeArchive.data??undefined} archiveFailed={cmeArchive.isError} onClose={()=>setObservatoryMode("earth")}/>}
      {eventOpen && <LivePassport now={now} sun={xr} wind={wind} kp={kp} onClose={() => setEventOpen(false)} />}
      {passportOpen && <DataPassport now={now} feeds={feedLines} timeline={timeline} sample={sample} estimatedArrival={arrival} modelR0={model.r0} missingBz={bz === null} onClose={() => setPassportOpen(false)} onRefresh={requestRefresh} />}
      {fieldOpen && <Overlay title="Inspect Earth's magnetic field" onClose={() => setFieldOpen(false)} wide><FieldExplorer core={core} target={fieldTarget} onTarget={setFieldTarget} /></Overlay>}
      {tourOpen && <Guide onClose={() => setTourOpen(false)} onView={chooseView} onField={() => { setTourOpen(false); setFieldOpen(true); }} onPhotos={() => { setTourOpen(false); setGalleryOpen(true); }} />}
      {helpOpen && (
        <Overlay title="Controls, comfort & accessibility" onClose={() => setHelpOpen(false)}>
          <p className="guide-copy">Drag the 3D view to orbit, scroll or pinch to zoom. Click the globe to inspect its IGRF-14 field at that geographic position.</p>
          <div className="guide-shortcuts">
            <p><kbd>1</kbd> Global · <kbd>2</kbd> Earth · <kbd>3</kbd> Tail · <kbd>4</kbd> SAA · <kbd>5</kbd> Arctic</p>
            <p><kbd>L</kbd> Live · <kbd>E</kbd> Earth only · <kbd>F</kbd> Focus · <kbd>G</kbd> Satellite photos · <kbd>I</kbd> Field explorer · <kbd>D</kbd> Data passport</p>
            <p><kbd>P</kbd> Future NOAA predictions · <kbd>M</kbd> Mission Lab · <kbd>W</kbd> Grid &amp; GEO · <kbd>R</kbd> Ionosphere & RF · <kbd>S</kbd> Sun's magnetic field · <kbd>T</kbd> 4D Time Atlas · <kbd>V</kbd> Cycle field-line detail · <kbd>?</kbd> or <kbd>H</kbd> Help · <kbd>Esc</kbd> Close overlays</p>
          </div>
          <div className="guide-actions">
            <button className="btn" role="switch" aria-checked={lowPower} onClick={() => setLowPower((v) => !v)}>{lowPower ? "✓ Low-power mode" : "Low-power mode"}</button>
            <button className="btn" role="switch" aria-checked={motionOff} onClick={() => setReducedMotion((v) => !v)}>{motionOff ? "✓ Reduce motion" : "Reduce motion"}</button>
            <button className="btn" onClick={resetPrefs}>Reset display settings</button>
          </div>
          <p className="caveat">The operating system's reduced-motion setting is always honored. Only display preferences are saved in this browser. Shared view links can override focus, Earth-only and camera settings.</p>
        </Overlay>
      )}

      {drawer && (
        <div className="drawer-bg" onClick={() => setDrawer(false)}>
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="Sources and methodology" onClick={(e) => e.stopPropagation()}>
            <button className="btn-ghost close" onClick={() => setDrawer(false)} autoFocus>Close</button>
            <h2>Sources & methodology</h2>
            <h3>Data (fetched in your browser every 60 s)</h3>
            <ul>
              <li><a href={URLS.mag} target="_blank" rel="noreferrer">NOAA SWPC RTSW magnetometer 1-min</a> — Bz GSM, Bt. Active spacecraft preferred. <StatusDot s={st.mag} /></li>
              <li><a href={URLS.wind} target="_blank" rel="noreferrer">NOAA SWPC RTSW plasma 1-min</a> — speed, density. <StatusDot s={st.wind} /></li>
              <li><a href={URLS.kp} target="_blank" rel="noreferrer">NOAA planetary K-index</a> <StatusDot s={st.kp} /></li>
              <li><a href={URLS.ovation} target="_blank" rel="noreferrer">NOAA OVATION aurora nowcast</a> (model) <StatusDot s={st.ov} /></li>
              <li><a href="https://kp.gfz.de/en/hp30-hp60" target="_blank" rel="noreferrer">GFZ Potsdam Hp30</a> (optional; may be blocked by browser CORS) <StatusDot s={st.hp} /></li>
              <li><a href="https://services.swpc.noaa.gov/json/goes/primary/xrays-1-day.json" target="_blank" rel="noreferrer">NOAA GOES X-ray sensor, 0.1–0.8 nm long band</a> — measured flare flux, not forecast.</li>
              <li><a href="https://epic.gsfc.nasa.gov/" target="_blank" rel="noreferrer">NASA DSCOVR EPIC latest natural-color images</a> — real photographs released after processing, timestamped.</li>
              <li><a href="https://www.star.nesdis.noaa.gov/GOES/fulldisk.php?sat=G19" target="_blank" rel="noreferrer">NOAA GOES-East / GOES-19 GeoColor full disk</a> — daytime true-color / nighttime IR composite.</li>
              <li><a href="https://www.star.nesdis.noaa.gov/GOES/fulldisk.php?sat=G18" target="_blank" rel="noreferrer">NOAA GOES-West / GOES-18 GeoColor full disk</a>.</li>
            </ul>
            <h3>Model</h3>
            <p>P = n · 1.6726×10⁻⁶ · v² nPa. Shue et al. (1998): r₀ = (10.22 + 1.29 tanh(0.184(Bz + 8.14))) · P<sup>−1/6.6</sup>, α = (0.58 − 0.007 Bz)(1 + 0.024 ln P), r(θ) = r₀ (2/(1+cos θ))<sup>α</sup>. Inputs clamped (P 0.1–100 nPa, Bz ±50 nT). Propagation: flat delay 1.5×10⁶ km ÷ v; the live view uses the newest L1 sample whose estimated arrival has already happened. Missing values are dropped, never filled. Bow shock (1.32 × r₀), field lines and tail are schematic.</p>
            <p>Core field: IGRF-14 spherical harmonics (degree 13) on a spherical Earth (r = 6371.2 km; geodetic correction ignored). Dip poles = points where the field is vertical, found by numerical search; speed = great-circle distance between the pole now and one year earlier. SAA = minimum of surface total intensity on a 2° grid. These are model values, not live measurements, and change over years.</p>
            <h3>Citations</h3>
            <ul>
              <li>IAGA Working Group V-MOD, IGRF-14 (2024). <a href="https://www.ncei.noaa.gov/products/international-geomagnetic-reference-field" target="_blank" rel="noreferrer">NOAA NCEI IGRF</a> — coefficients bundled, evaluated to degree 13 in-browser.</li>
              <li>Shue, J.-H. et al. (1998), JGR 103(A8), 17691. <a href="https://doi.org/10.1029/98JA01103" target="_blank" rel="noreferrer">doi:10.1029/98JA01103</a></li>
              <li>Shue, J.-H. et al. (1997), JGR 102(A5), 9497. <a href="https://doi.org/10.1029/97JA00196" target="_blank" rel="noreferrer">doi:10.1029/97JA00196</a></li>
              <li>Newell, P. et al. OVATION Prime — <a href="https://www.swpc.noaa.gov/products/aurora-30-minute-forecast" target="_blank" rel="noreferrer">NOAA SWPC</a></li>
              <li>Matzka, J. et al. (2021) Kp & Hpo indices, GFZ — <a href="https://doi.org/10.5880/Hpo.0002" target="_blank" rel="noreferrer">doi:10.5880/Hpo.0002</a></li>
            </ul>
            <h3>Imagery & credits</h3>
            <p>Earth day/night textures: NASA Blue Marble / Earth at Night (public domain), via the three.js examples. Data courtesy of NOAA SWPC and GFZ Potsdam. Layer organization and source-state feedback inspired by <a href="https://github.com/bilawalsidhu/gods-eye-view" target="_blank" rel="noreferrer">God’s Eye View</a> (independently implemented). Conceptual inspiration: <a href="https://github.com/Kracht/AEGIS" target="_blank" rel="noreferrer">AEGIS</a> (MIT) and <a href="https://terra.terryelemans.nl/" target="_blank" rel="noreferrer">TERRA</a>; implemented independently, no code copied.</p>
            <p>IGRF-14 model status: definitive DGRF 1945–2020, earlier historical IGRF non-definitive; 2025 IGRF non-definitive and 2025–2030 secular variation predictive (<a href="https://doi.org/10.1186/s40623-025-02360-0" target="_blank" rel="noreferrer">IAGA IGRF-14 technical description</a>). The field inspector gives internal main field at geocentric radius, not a street-level compass calibration.</p>
            <p className="caveat">Scientific status: NOAA L1/X-ray are measured upstream/sun sensors; Shue, OVATION and IGRF are models or forecasts; the bow shock/field lines are schematic. The Earth texture is historical imagery; EPIC/GOES are dated satellite observations. Not an operational forecast. For official alerts use <a href="https://www.swpc.noaa.gov/" target="_blank" rel="noreferrer">NOAA SWPC</a>.</p>
            <footer aria-label="About Magnetosphere">
              <h3>About Magnetosphere</h3>
              <ul>
                <li><a href="https://github.com/Svyable/magnetosphere" target="_blank" rel="noreferrer">Source</a></li>
                <li><a href="https://github.com/Svyable" target="_blank" rel="noreferrer">Sven Hardy Benson</a></li>
                <li><a href="https://svyable.github.io/LibLib/galaxy/" target="_blank" rel="noreferrer">Explore the Svyable galaxy</a></li>
              </ul>
            </footer>
          </aside>
        </div>
      )}
    </div>
  );
}
