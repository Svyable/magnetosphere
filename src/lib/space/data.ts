import { GLOTEC_INDEX, GLOTEC_MAX_AGE, tecRefs, parseTec } from "./glotec";
import { EPIC_API, parseEpic } from "./epic";
import { parseXray, XRAY_URL } from "./xray";
import { FORECAST_URLS, parseKpForecast, parseGeomagBulletin, parse27DayOutlook } from "./forecast";
import { OPS_URLS, parseAlerts, parseThreeDayForecast } from "./ops";
import { EFIELD_INDEX_URL, efieldStats, efieldUrls, parseEfield, pickEvery } from "./geoelectric";
import { GOES_MAG_URLS, parseGoesLongitudes, parseGoesMag } from "./goes-mag";
import { parseRegions, parseSolarProbabilities, SUN_URLS } from "./sun-mag";
import { ENLIL_URL, parseEnlil } from "./enlil";
import { ARCHIVE_BASE, parseCmeArchive } from "./ccmc";
import { useQuery } from "@tanstack/react-query";
import { parseHp30, parseKp, parseMag, parseOvation, parseWind } from "./model";

const SWPC = "https://services.swpc.noaa.gov";
export const URLS = {
  mag: `${SWPC}/json/rtsw/rtsw_mag_1m.json`,
  wind: `${SWPC}/json/rtsw/rtsw_wind_1m.json`,
  kp: `${SWPC}/products/noaa-planetary-k-index.json`,
  ovation: `${SWPC}/json/ovation_aurora_latest.json`,
  hp30: "https://kp.gfz.de/app/json/",
};

export async function getJson(url: string): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20_000);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getText(url: string): Promise<string> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20_000);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(timer); }
}

const opts = { refetchInterval: 60_000, refetchOnWindowFocus: false, retry: 1, staleTime: 30_000 } as const;

export const useMag = () => useQuery({ queryKey: ["mag"], queryFn: async () => parseMag(await getJson(URLS.mag)), ...opts });
export const useWind = () => useQuery({ queryKey: ["wind"], queryFn: async () => parseWind(await getJson(URLS.wind)), ...opts });
export const useKp = () => useQuery({ queryKey: ["kp"], queryFn: async () => parseKp(await getJson(URLS.kp)), ...opts });
export const useOvation = () =>
  useQuery({ queryKey: ["ovation"], queryFn: async () => parseOvation(await getJson(URLS.ovation)), ...opts });
/** Full NOAA OVATION grid, including *zero-valued* cells. Fetch only when
 * someone opens the point inspector; keep the lighter thresholded globe data.
 * A zero-valued grid cell is not an estimate of actual sky visibility.
 */
export const useOvationGrid = (enabled: boolean) =>
  useQuery({
    queryKey: ["ovation-full-grid"], enabled,
    queryFn: async () => parseOvation(await getJson(URLS.ovation), 0),
    refetchInterval: enabled ? 5 * 60_000 : false, retry: 1, staleTime: 2 * 60_000,
  });
export const useHp30 = () =>
  useQuery({
    queryKey: ["hp30"],
    queryFn: async () => {
      const end = new Date();
      const start = new Date(end.getTime() - 24 * 3600_000);
      const f = (d: Date) => d.toISOString().slice(0, 19) + "Z";
      return parseHp30(await getJson(`${URLS.hp30}?start=${f(start)}&end=${f(end)}&index=Hp30`));
    },
    ...opts,
    retry: 0,
    refetchInterval: 300_000,
  });


export const useXray = () =>
  useQuery({ queryKey: ["xray"], queryFn: async () => parseXray(await getJson(XRAY_URL)), ...opts });

/** Deferred: only fetched when the gallery is opened. */
export const useEpic = (enabled: boolean) =>
  useQuery({ queryKey: ["epic"], queryFn: async () => parseEpic(await getJson(EPIC_API)), enabled, retry: 1, refetchInterval: enabled ? 15 * 60_000 : false, refetchOnWindowFocus: false, staleTime: 10 * 60_000 });

export const GOES = {
  east: { sat: "GOES-19", code: "G19", label: "GOES-East", lon: "75.2°W", dir: "GOES19" },
  west: { sat: "GOES-18", code: "G18", label: "GOES-West", lon: "137.0°W", dir: "GOES18" },
} as const;
export type GoesKey = keyof typeof GOES;
export const goesImageUrl = (k: GoesKey, size = 1808) => `https://cdn.star.nesdis.noaa.gov/${GOES[k].dir}/ABI/FD/GEOCOLOR/${size}x${size}.jpg`;
export const goesPageUrl = (k: GoesKey) => `https://www.star.nesdis.noaa.gov/GOES/fulldisk.php?sat=${GOES[k].code}`;

/** Server Last-Modified of the "latest" GeoColor file (file update time; the scan time is burned into the image). */
export const useGoesMeta = (k: GoesKey, enabled: boolean) =>
  useQuery({
    queryKey: ["goes", k], enabled, retry: 1, refetchInterval: enabled ? 5 * 60_000 : false, refetchOnWindowFocus: false,
    queryFn: async () => {
      const r = await fetch(goesImageUrl(k, 678), { method: "HEAD", cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const lm = r.headers.get("last-modified");
      const t = lm ? Date.parse(lm) : NaN;
      return { lastModified: Number.isFinite(t) ? t : null };
    },
  });
/**
 * NOAA forecasters publish updated products at their own cadence.
 * A successful browser fetch is never presented as the forecast issuance time.
 * 3-day Kp JSON has time tags / provenance flags but no independent issue stamp.
 */
export const useKpForecast = () =>
  useQuery({
    queryKey: ["kp-forecast-72h"],
    queryFn: async () => parseKpForecast(await getJson(FORECAST_URLS.kp)),
    refetchInterval: 10 * 60_000, refetchOnWindowFocus: true,
    retry: 1, staleTime: 5 * 60_000,
  });

export const useGeomagBulletin = (enabled: boolean) =>
  useQuery({
    queryKey: ["noaa-geomag-bulletin"], enabled,
    queryFn: async () => parseGeomagBulletin(await getText(FORECAST_URLS.geomag)),
    refetchInterval: enabled ? 30 * 60_000 : false, refetchOnWindowFocus: true,
    retry: 1, staleTime: 20 * 60_000,
  });

export const use27DayOutlook = (enabled: boolean) =>
  useQuery({
    queryKey: ["noaa-27-day-outlook"], enabled,
    queryFn: async () => parse27DayOutlook(await getText(FORECAST_URLS.outlook)),
    refetchInterval: enabled ? 2 * 3600_000 : false, refetchOnWindowFocus: true,
    retry: 1, staleTime: 60 * 60_000,
  });

/** NOAA-issued alerts/watches/warnings. Always on: the dashboard shows what is in effect. */
export const useSwpcAlerts = () =>
  useQuery({
    queryKey: ["noaa-swpc-alerts"],
    queryFn: async () => parseAlerts(await getJson(OPS_URLS.alerts)),
    refetchInterval: 2 * 60_000, refetchOnWindowFocus: true,
    retry: 1, staleTime: 60_000,
  });

/** Dated 3-day forecast (S1+ radiation storm, R1–R2 / R3+ radio blackout probabilities). */
export const useThreeDayForecast = (enabled: boolean) =>
  useQuery({
    queryKey: ["noaa-3-day-forecast"], enabled,
    queryFn: async () => parseThreeDayForecast(await getText(OPS_URLS.threeDay)),
    refetchInterval: enabled ? 30 * 60_000 : false, refetchOnWindowFocus: true,
    retry: 1, staleTime: 20 * 60_000,
  });

/**
 * Newest NOAA/USGS geoelectric field map (EMTF 3D, ~50 kB gzipped). The index is small; the
 * map refreshes every 5 minutes to keep load on NOAA modest (the product itself is 1-minute).
 */
export const useGeoelectricLatest = (enabled: boolean) =>
  useQuery({
    queryKey: ["noaa-efield-latest"], enabled,
    queryFn: async () => {
      const urls = efieldUrls(await getJson(EFIELD_INDEX_URL));
      if (!urls.length) throw new Error("NOAA geoelectric index lists no maps");
      return { map: parseEfield(await getJson(urls[0]!.url), urls[0]!.url), index: urls };
    },
    refetchInterval: enabled ? 5 * 60_000 : false, refetchOnWindowFocus: false, retry: 1, staleTime: 4 * 60_000,
  });

/** Seven maps across the last hour (~350 kB gzipped). Only while the Grid & GEO panel is open. */
export const useGeoelectricHour = (index: { url: string; t: number }[] | undefined, enabled: boolean) =>
  useQuery({
    queryKey: ["noaa-efield-hour", index?.[0]?.url], enabled: enabled && !!index?.length,
    queryFn: async () => {
      const picks = pickEvery(index!, 60 * 60_000, 7);
      const maps = await Promise.all(picks.map(async p => {
        try { return { t: p.t, stats: efieldStats(parseEfield(await getJson(p.url), p.url)) }; }
        catch { return { t: p.t, stats: null }; } // a missing minute stays missing
      }));
      return maps;
    },
    refetchOnWindowFocus: false, retry: 0, staleTime: 10 * 60_000,
  });

/** GOES-19 (primary) and GOES-18 (secondary) magnetometers at geosynchronous orbit, plus NOAA's slots. */
export const useGoesMag = (enabled: boolean) =>
  useQuery({
    queryKey: ["noaa-goes-mag"], enabled,
    queryFn: async () => {
      // One retry per feed: NOAA rewrites these files every minute and a single read can fail mid-write.
      const once = (u: string) => getJson(u).catch(() => new Promise(r => setTimeout(r, 1500)).then(() => getJson(u)));
      const [p, s, l] = await Promise.allSettled([once(GOES_MAG_URLS.primary), once(GOES_MAG_URLS.secondary), once(GOES_MAG_URLS.longitudes)]);
      if (l.status !== "fulfilled") throw new Error("NOAA GOES longitude list unavailable");
      const samples = [p, s].flatMap(r => (r.status === "fulfilled" ? parseGoesMag(r.value) : []));
      if (!samples.length) throw new Error("NOAA GOES magnetometer feeds unavailable");
      return { samples, longitudes: parseGoesLongitudes(l.value), partial: p.status !== "fulfilled" || s.status !== "fulfilled" };
    },
    refetchInterval: enabled ? 2 * 60_000 : false, refetchOnWindowFocus: true, retry: 1, staleTime: 90_000,
  });

/**
 * NOAA WSA–Enlil model at Earth (~200 kB gzipped). Loaded on the dashboard because the
 * modelled CME arrival is headline information; refreshed every 30 min. The file's
 * Last-Modified (a CORS-safelisted header) is when NOAA last rewrote the file (every few
 * minutes, even with an unchanged run), never the model run time.
 */
export const useEnlil = () =>
  useQuery({
    queryKey: ["noaa-enlil"],
    queryFn: async () => {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 30_000);
      try {
        const r = await fetch(ENLIL_URL, { signal: ctl.signal, cache: "no-store" });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const lm = Date.parse(r.headers.get("last-modified") ?? "");
        return { points: parseEnlil(await r.json()), fileUpdatedAt: Number.isFinite(lm) ? lm : null };
      } finally { clearTimeout(timer); }
    },
    refetchInterval: 30 * 60_000, refetchOnWindowFocus: false, retry: 1, staleTime: 15 * 60_000,
  });

/**
 * NASA CCMC CME Scoreboard, via the hourly forecast archive (CCMC's API is not browser-accessible).
 * A missing archive (404 before the first run) resolves to null rather than an error.
 */
export const useCmeArchive = () =>
  useQuery({
    queryKey: ["ccmc-cme-archive"],
    queryFn: async () => {
      const r = await fetch(ARCHIVE_BASE + "latest/ccmc-cme.json", { cache: "no-store" });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return parseCmeArchive(await r.json());
    },
    refetchInterval: 15 * 60_000, refetchOnWindowFocus: false, retry: 1, staleTime: 10 * 60_000,
  });

/** NOAA active regions (daily, with magnetic classes) and 3-day whole-disk flare/proton probabilities. */
export const useSunMagnetic = (enabled: boolean) =>
  useQuery({
    queryKey: ["noaa-solar-regions"], enabled,
    queryFn: async () => {
      const [r, p] = await Promise.allSettled([getJson(SUN_URLS.regions), getJson(SUN_URLS.probabilities)]);
      if (r.status !== "fulfilled") throw new Error("NOAA solar region list unavailable");
      return { rows: parseRegions(r.value), probs: p.status === "fulfilled" ? parseSolarProbabilities(p.value) : null };
    },
    refetchInterval: enabled ? 30 * 60_000 : false, refetchOnWindowFocus: false, retry: 1, staleTime: 20 * 60_000,
  });


/** Numerical GloTEC map requested only for the native mission/inspector.
 * Index time is not enough: the selected file must validate independently. */
export const useGlotec = (enabled:boolean) => useQuery({
 queryKey:["noaa-glotec-native"],enabled,
 queryFn:async()=>{
  const now=Date.now();
  const ref=tecRefs(await getJson(GLOTEC_INDEX),now)[0];
  if(!ref||now-ref.t>GLOTEC_MAX_AGE)throw Error("No current NOAA GloTEC file");
  return parseTec(await getJson(ref.url),ref);
 },
 refetchInterval:enabled?5*60_000:false,refetchOnWindowFocus:false,retry:1,staleTime:4*60_000,
});
