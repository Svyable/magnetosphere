# MAGNETOSPHERE / EARTH NOW

An independent, browser-based **scientific observatory of Earth's changing magnetic environment**. Live upstream solar-wind measurements, an empirical magnetopause, the IGRF-14 internal magnetic field, near-Earth aurora forecasts, and **real dated pictures of Earth** appear together without confusing a simulation with a photograph.

This repository is the dedicated source home for the Magnetosphere project, migrated from [the original Lovable application](https://lovable.dev/projects/f874a3b9-6b9c-4a64-8ce8-84cfa4f9917e) at its November 17, 2026 commit `df734917`. GitHub is now the development source of truth. **Changes here do not automatically appear in Lovable until the repositories are linked or reconciled**.

## Start locally

Requires a current Node.js runtime and network access for dependency installation, live feeds, and satellite image requests.

```bash
bun install --frozen-lockfile
bun run dev
# Follow the local URL printed by Vite
```

For quality checks:

```bash
bunx tsc --noEmit
bun run test
bun run build
```

No NOAA/NASA API key is required for the public data accessed by the browser.

## Exploring

- **New quiet first impression:** only 10 *possible* illustrative field paths (the actual drawn count can be lower due to geometry clipping). Switch between **Quiet** (default), **Balanced** (28 candidates), and **Detailed** (original 80 candidates) under *Field-line clarity* on the left. `V` cycles modes. This adjusts visual density and opacity, not magnetic field resolution, and persists on this browser and in share links (`detail=quiet`).
- **The globe now shows an explicit loading state** until its NASA-origin day/night textures are ready, rather than flashing an empty black WebGL canvas. Browser screenshots wait for this readiness signal.
- **New visitors land on a close-up of Earth**, with the magnetic/auroral overlays available in context. `1` Global reveals the physically much larger magnetopause (Earth appears appropriately small relative to a roughly 10-Earth-radius boundary); `2` Earth restores the close-up. Explicit share links such as `?view=global` retain that camera choice.
- Drag or pinch to orbit/zoom. `1` Global, `2` Earth, `3` Tail, `4` SAA, `5` Arctic.
- `E` toggles **Earth-only mode** (restores your original selected layers when off); `F` toggles an uncluttered focus mode.
- `G` opens the **Eyes on Earth** gallery: NASA DSCOVR EPIC natural-color actual photographs and NOAA GOES-East/West GeoColor full-disk composites, all labeled for their distinct source, cadence, and age. NASA's EPIC release can be days old.
- `I` opens the **IGRF-14 field explorer**. Click the 3D globe or enter latitude/longitude to inspect field strength, compass declination, inclination, annual change, and distance from the modeled South Atlantic Anomaly minimum.
- `L` returns from the 4-hour measured wind timeline to live. `?` displays keyboard shortcuts and accessibility/power settings. `Esc` closes overlays.
- Guided **Explore tour** explains solar-wind pressure, empirical boundaries, the NOAA aurora forecast, pole drift, SAA, and actual Earth imagery.
- Export a PNG of the rendered 3D scene or download the **measured NOAA L1 timeline as CSV**, with estimated Earth-arrival times in a separate column. Copy share links that include layer, camera, focus, replay and optional inspected latitude/longitude. Display preferences are saved locally and can be reset.

### Sources: what is and is not directly observed

| Layer | Public source | Status |
| --- | --- | --- |
| Upstream solar wind (speed, density, IMF Bz/Bt) | [NOAA SWPC real-time solar wind](https://www.swpc.noaa.gov/products/real-time-solar-wind) | L1 spacecraft **measurements**; advection to Earth is an estimate |
| Magnetopause size/shape | [Shue et al. (1998)](https://doi.org/10.1029/98JA01103) | **Empirical statistical fit**, not a global live scan |
| Bow shock, plasma sheet, schematic field lines | Our illustrated 3D geometry | **Illustrative**, not an MHD model or traced measurements |
| Aurora | [NOAA OVATION](https://www.swpc.noaa.gov/products/aurora-30-minute-forecast) | **Short-term model forecast**, not a photo |
| Planetary Kp / Hp30 | [NOAA](https://www.swpc.noaa.gov/products/planetary-k-index) / [GFZ Potsdam](https://kp.gfz.de/en/hp30-hp60) | Ground-derived indices, with different time bins |
| Internal surface field / SAA / dip poles | [IAGA IGRF-14 via NOAA NCEI](https://www.ncei.noaa.gov/products/international-geomagnetic-reference-field) | **Model**, historical/non-definitive IGRF before 1945; definitive DGRF 1945–2020; non-definitive 2025 IGRF; predicted 2025–2030 secular variation |
| Solar X-ray flare class | [NOAA GOES X-rays](https://services.swpc.noaa.gov/json/goes/primary/xrays-1-day.json) | **Measured** 0.1–0.8 nm long-band flux; not a forecast |
| DSCOVR/EPIC Earth disk | [NASA EPIC](https://epic.gsfc.nasa.gov/) | **Real dated photograph** of the sunlit Earth, delayed by processing |
| GOES-East / GOES-West | [NOAA STAR G19](https://www.star.nesdis.noaa.gov/GOES/fulldisk.php?sat=G19) / [G18](https://www.star.nesdis.noaa.gov/GOES/fulldisk.php?sat=G18) | **Recent geostationary GeoColor composites**, visible/IR mix at night |
| 3D globe day/night imagery | NASA Blue Marble and Earth at Night via [three.js examples](https://github.com/mrdoob/three.js/tree/r160/examples/textures/planets) | **Historical geographic textures**, never labeled as a current satellite camera |

The L1-to-Earth estimate is a simplified ~1.5 million km ÷ wind speed propagation. Real plasma discontinuities and spacecraft position make it uncertain; the app labels stale or missing data rather than inventing observations. SAA weak field does **not** quantify a spacecraft's received radiation dose.

## Social link preview

The public Pages URL has a static 1200 × 630 JPEG card in `public/social/magnetosphere-earth-v2.jpg` with Open Graph and X large-image metadata in the prerendered document. The card is an original schematic illustration using this repository's historical NASA-origin day/night textures (the exact assets attributed above) and the same dipole-guided curve relationship as the app. The v2 artwork uses the native IGRF-14 model (`src/lib/space/igrf.ts` and `igrf14.json`, source revision `7157b2edc599534a1e662b08fef7cad4723525f5`): `coeffsAt(2025)`, `intensityGrid(c, 2)`, and `dipPole(c, true)`. The 16,380-cell geocentric surface intensity grid yields a minimum at 26°S, 60°W (about 22,094 nT), shown in purple with a soft modeled low-field overlay using the app’s 34,000/32,000 nT edge/inner threshold convention; the cyan dip-pole marker is about 85.70°N, 138.77°E. These coordinates rotate with the historical textures while schematic field meridians rotate decoratively. Purple is an illustrative model visualization, not measured radiation, a live satellite photograph or a current field measurement. The earlier v1 JPEG and MP4 remain at their original URLs. The Pages workflow checks static metadata, image dimensions and exact public bytes using a crawler-style request; external platforms can retain cached cards, so a new filename is used for a new artwork revision. No live data or app state is needed for this preview.

Share the separate [Earth in motion](https://svyable.github.io/magnetosphere/social/watch/) URL for an original, silent, twelve-second accelerated rotation with a native video player and a downloadable MP4. It supplies legacy-compatible X Player Card metadata, a static poster, and an HTTPS iframe player; whether X renders an inline player rather than a still or plain link is controlled by X, which may cache cards and whose current public player documentation redirects to the general developer overview. The main observatory retains its reliable large-image card. The page respects reduced-motion preferences and never automatically plays in the iframe. No live physics or telemetry is represented.

## Project map

- `src/components/mag/MissionApp.tsx`: application controls, status, measured timeline and provenance.
- `src/components/mag/Scene.tsx`: globe, meshes, 3D field/pole/SAA overlays, geographic picking.
- `src/components/mag/Gallery.tsx`: date-stamped NASA/NOAA satellite evidence panel.
- `src/components/mag/FieldExplorer.tsx`: geocentric IGRF surface-field inspection.
- `src/components/mag/SolarActivity.tsx`: NOAA GOES X-ray measurements and flare class.
- `src/lib/space/*.ts`: testable physics, NOAA/NASA parsers, research CSV export, IGRF model and preferences.
- `src/lib/space/*.test.ts`: science/data-integrity tests.
- `.github/workflows/ci.yml`: typecheck, tests, build checks on PRs.

## Attributions & constraints

The implementation uses concepts from [AEGIS](https://github.com/Kracht/AEGIS) (MIT) and [TERRA](https://terra.terryelemans.nl/) without copying TERRA source. Bundled NASA-origin Earth imagery is attributed to NASA via three.js examples; source imagery and external data retain their respective usage terms. Hosting must allow WebGL and browser access to NOAA/NASA sources. A public NOAA/GFZ/NASA feed can be offline or blocked by CORS; the UI falls back to visible unavailability, not fake telemetry.

This is a scientific visualization and educational tool, **not** an operational space-weather warning service. For official alerts, consult [NOAA SWPC](https://www.swpc.noaa.gov/).

## Source refresh receipts

The visible NOAA alerts product is checked by the browser every 60 seconds while active, with stale-query refresh on foreground focus and an explicit refresh action that also checks the current Kp forecast. It is ordinary public GET polling, not a NOAA push subscription/webhook or a guaranteed delivery latency. Hidden tabs do not continue these periodic requests. Repeated manual refreshes coalesce an in-flight query rather than abort/restart it; alert failures get no immediate automatic retry, and requests time out after 20 seconds while respecting cancellation.

`src/lib/space/source-check.ts` supplies reusable check/transport policy with injected current time and fetch for tests. Browser retrieval timestamps, observation timestamps and dated forecast/message issuance are distinct. A recently retrieved, unchanged or empty valid product is current *as a check*, not a safety all-clear; a failed, impossible or >3-minute-old check cannot verify present warning status. Malformed partial lists are rejected, rather than silently dropping an alert. Always consult NOAA SWPC for operational decisions.

The existing hourly forecast-archive workflow remains separate from the direct browser checks; GitHub schedules are best-effort. Its alerts receipt records each archive attempt, the last successful check, the latest source issuance, message count and exact payload digest, retaining last success on error. The legacy monthly serial projection keeps the newest issue rather than overwriting it with an older revision. Newly observed exact revisions are stored separately by month and digest; equal-minute conflicting latest revisions remain ambiguous, not a current-status claim. Historical variants absent from prior archives are not backfilled. Corrupt prior month files fail closed instead of being silently replaced. The archive is not a substitute for the current direct product, not guaranteed to capture every transient issuance, and is not an operational alert feed.

Deterministic checks: `bun run test` (source receipt, cancellation/timeout, malformed lists, message issue/validity/cancellation), `bunx tsc --noEmit`; ordinary browser smoke tests cover explicit refresh and failed state. External feed health remains separately checked.

## Public-feed audit (GitHub Actions)

The app's live upstream data cannot be validated by unit tests alone. The dedicated [public source audit workflow](.github/workflows/feed-health.yml) runs every six hours and can also run manually. It checks real NOAA RTSW plasma and magnetic-field JSON, NOAA Kp, OVATION forecast metadata, GOES X-ray flux, NASA DSCOVR/EPIC catalogue timestamps, the NOAA alerts/watches/warnings product schema, and whether NOAA GOES-East/West GeoColor image endpoints respond.

Each run writes a UTC, source-attributed **feed-health.json** and a Markdown report as GitHub Actions artifacts (14-day retention) and adds a summary to the run. The core NOAA L1 sources can fail the scheduled workflow if they are unavailable, stale, or incompatible with our parser. Pull-request audits report errors without blocking an otherwise working scientific code change. Check the [Actions tab](https://github.com/Svyable/magnetosphere/actions/workflows/feed-health.yml) for the most recent evidence.

**Interpretation:** This is a check from one GitHub-hosted runner, **not** global service monitoring; an unreachable feed does not prove a worldwide outage. It validates URL availability, JSON shape and source timestamp freshness—not browser CORS, image content, WebGL, physical accuracy of the Shue model, or an operational forecast. A recent NASA EPIC image is labeled **released**, never live; NOAA GOES image HTTP Last-Modified is *not* assumed to be acquisition time. The on-screen **Data Passport** provides a corresponding user-visible source/freshness ledger.

## The Sun's magnetic field now (`S`)

Every flare, CME and solar energetic particle event starts in the Sun's magnetic field. The **☉ Sun's field** panel shows it as it is today:

- **NASA SDO/HMI's latest magnetogram** (white = field out of the Sun, black = into it), greyscale or colour, refreshed by NASA about every 15 minutes.
- **NOAA's numbered active regions** drawn on that disk, coloured by their **Mount Wilson magnetic class** (α simple → βγδ most flare-productive). Positions come from NOAA's Carrington longitudes and the central-meridian longitude for the moment shown, so they turn with the Sun; on 2026-11-29 all four listed regions landed within ~3° of the strong-field patches in the 13:30 UTC magnetogram.
- **Earth's magnetic footpoint** on the Sun — the Parker-spiral estimate from the measured L1 solar-wind speed (~60° W at 400 km/s). Regions near it are best placed to send energetic particles to Earth; real connectivity often differs by tens of degrees.
- A per-region table (position now, class, spots and area with change over the file, NOAA C/M/X probabilities, flares, days to the west limb) and NOAA's whole-Sun 3-day flare and proton probabilities.

Code: `src/lib/space/sun-mag.ts` (tested on real NOAA fixtures, Meeus examples and the HMI cross-check), `SunMagnetic.tsx`.

## Grid & GEO: hidden instruments (`W`)

Two NOAA products that public space-weather sites rarely surface, shown on the 3D globe and in the **⚡ Grid & GEO** panel:

- **Power-grid geoelectric field** — NOAA SWPC + USGS [geoelectric field maps](https://www.swpc.noaa.gov/products/geoelectric-field-models-1-minute) (EMTF 3D model, `InterMagEarthScope`): the electric field (mV/km) that geomagnetic activity induces in the ground on a 0.5° grid over the contiguous US, computed every minute from USGS/INTERMAGNET magnetometers and magnetotelluric transfer functions measured by the NSF EarthScope survey. It drives geomagnetically induced currents in long conductors such as power lines. The panel shows the strongest cell and its distance to the nearest magnetometer, grid percentiles, threshold counts, a CONUS map, a one-hour pulse (seven sampled maps, fetched only while the panel is open) and the NERC TPL-007 8 V/km benchmark **for scale only**. It is a model on measured inputs; NOAA notes it still needs validation against measured fields and GIC, and a high field is not by itself an outage.
- **GOES magnetometers at geosynchronous orbit** — GOES-19 (primary) and GOES-18 (secondary) [magnetometer](https://www.swpc.noaa.gov/products/goes-magnetometer) data at NOAA's listed longitudes, coloured on the globe by what they measure. NOAA notes that dayside Hp dropping to near zero or below may mean the magnetopause is inside geosynchronous orbit; we flag a *possible crossing* only for ≥ 2 consecutive dayside (06–18 LT) minutes of Hp < 0, excluding arcjet-flagged samples, and never use nightside data. The panel sets this **measurement** beside the Shue **model** standoff (only when the L1 drivers are measured).

Code: `src/lib/space/geoelectric.ts`, `src/lib/space/goes-mag.ts` (tested on real NOAA fixtures against independent calculations), `GridGeo.tsx`, and two Scene layers (`efield`, `goes`; off by default).

## Forecast archive (issued products and CME ensemble)

Complements the [Kp forecast ledger](#forecast-accountability-immutable-public-noaa-prediction-receipts) (which owns the 72-hour Kp forecast, observed Kp and their scoring). The [forecast archive workflow](.github/workflows/forecast-archive.yml) runs hourly and writes to the separate **`forecast-archive` branch** (never `main`):

- every issued NOAA 3-day forecast (G/S/R), 3-day geomagnetic bulletin and 27-day outlook, named by their own `:Issued:` time;
- WSA–Enlil hourly summaries, snapshotted when the model content changes (NOAA rewrites the file every few minutes even with an unchanged run);
- every NOAA alert, watch and warning, by month (NOAA's own list only spans about 30 days);
- a validated copy of NASA CCMC's CME Scoreboard for the last 45 days. CCMC's API is not reachable from browsers, so the site reads this copy from `raw.githubusercontent.com`.

Each product is fetched independently; one failure never blocks the others, and nothing is filled in for a failed product (`latest/manifest.json` records per-product success). The script is `scripts/archive-forecasts.ts`.

## Real sky

The background is the real sky, not random dots:

- **Stars** — all ~15,600 catalogued stars brighter than V = 7.0 from the [HYG Database v4.1](https://github.com/astronexus/HYG-Database) (CC BY-SA 4.0), at J2000 positions, sized and coloured from catalogue magnitude and B–V (Ballesteros temperature → blackbody colour), drawn as round soft points. Low-power mode limits to V ≤ 5.5.
- **Milky Way** — a glow map built from the summed light of HYG stars with 7 < V ≤ 9.5 (a star-count map, not a photograph), looked up by real RA/Dec in a shader.
- **Sun, Moon and planets** — geocentric J2000 positions from [astronomy-engine](https://github.com/cosinekitty/astronomy) (MIT). The Moon is a 3D sphere at its true distance (~60 R<sub>E</sub>), lit by the scene's sunlight so its phase is right; Mercury–Saturn are drawn at their true positions; with HUD labels on, the brightest stars, planets and the Moon are named.
- **Alignment** — every object is placed by its RA offset from the Sun and its declination in the scene's tilted frame, so the Sun on +X sits in front of its true constellation. The scene's own Sun direction is approximate (±1–4°, no equation of time), and the whole sky inherits that small offset; relative positions are catalogue-exact.

Data and licences: `public/data/sky/README.md`. Science: `src/lib/space/sky.ts` (tested against the 2024-04-08 eclipse geometry, equinox precession and catalogue positions); renderer: `src/components/mag/RealSky.tsx`.

## Public hosting via GitHub Pages

The [Pages workflow](.github/workflows/publish-pages.yml) has a special `GITHUB_PAGES=1` build mode, with the correct `/magnetosphere/` base path and static TanStack Start prerendering. Normal Lovable and local builds retain their original root path and runtime. GitHub Pages was successfully published by [Actions run 44442668882](https://github.com/Svyable/magnetosphere/actions/runs/44442668882). The deployed project address is **https://svyable.github.io/magnetosphere/**. The GitHub Actions workflow (rather than a manually updated `docs/` folder) produces its static artifact and publishes it on successful `main` builds. Check [deployment history](https://github.com/Svyable/magnetosphere/actions/workflows/publish-pages.yml) for newer publish attempts.

To test static output on an installed development machine: `GITHUB_PAGES=1 bun run build`, then inspect `.output/public/index.html` and assets. The workflow also publishes a public `build-info.json` containing the exact Git commit and verifies, *after deployment*, that the Pages CDN serves that commit and the two Earth textures. This guards against the wrong Pages source (for example, a stale branch/`docs` folder) serving an older observatory despite a green build. The deployed site requests public NOAA/NASA feeds directly from browsers; browser CORS and WebGL support still need independent verification. The build route has no private server functions.

## 4D Temporal Observatory — 1900–2030 and 500 million years

Use the **4D Time Atlas** header button or keyboard `T`.

**Modern model (1900–2030)** computes Earth's global dipole moment from the *existing bundled IGRF-14 coefficients* at 5-year epochs and linear interpolation, with a vertical marker at 2012 and an explicitly dashed **2025–2030 forecast**. A second graph plots the degree-one Gauss coefficient vector change per year across each five-year interval (a long-term secular-variation proxy, **not** day-to-day solar-storm volatility). A CSV export contains precise coefficients-derived values, source epoch classifications, and rates.

The modern time slider controls the actual 3D core-field sphere/South Atlantic Anomaly/dip pole positions, **not a fabricated satellite photograph of 1900**. If the selected core epoch is more than 0.75 years from today, the app temporarily hides NOAA-driven magnetopause, wind, tail, aurora and schematic field lines without changing the user's saved layer toggles. Returning to “Current core field” restores them. The NOAA real-time/historical four-hour upstream scrubber is **a separate clock**. Share links can preserve the core year as `coreYear=2012`.

**Deep time (0–500 Ma)** has a separate evidence ribbon and age scrubber. It highlights **published intervals** such as the Cretaceous Normal (roughly 121–84 Ma), Kiaman reversed (318–267 Ma), Ordovician/Moyero reversed (485–463 Ma), Middle Jurassic frequent reversals (171–155 Ma), and recent Brunhes/Laschamp events. At unknown ages it says **“no reliable continuous global model”**, rather than drawing invented field strength. Ancient polarity regimes are **not** measurements of dipole amplitude; no deep-time Earth globe reconstruction is claimed.

External datasets to integrate with appropriate rights and error models in future releases:

- **gufm1**, 1590–1990: historical shipping/land observations, but axial strength is poorly constrained before ~1840 and the original gufm1 model imposed a historical extrapolation. [Published model](https://geomag.colorado.edu/gufm1).
- **CALS10k.2** via GFZ: about 10,000 years of archeomagnetic and sedimentary global paleomagnetic reconstructions with dating uncertainty. [Official GFZ data](https://www.gfz.de/en/section/geomagnetism/data-products-services/mag-models/calsxk-10000-3000-years-bp).
- **GGF100k / LSMOD.2**, up to 100,000 years: global field reconstructions based on sediments and volcanics, not direct measurements. [Review](https://doi.org/10.1029/2019RG000656).
- **PINT v8.2.0**, ~50 ka to 4.2 Ga: 4,854 *local rock* paleointensity site records spanning heterogeneous ages, with reliability scores and serious sampling/dating biases. It is **not** a smooth global field series. [2026 study](https://doi.org/10.1093/gji/ggaf490) (link to source; the dataset is not redistributed in our app).

**Important scientific inference:** From bundled IGRF-14 coefficients, the degree-one dipole declined about **7.6% over 1900–2025** and about **0.61% from 2012–2025**. There is no special abrupt 2012 break in this global moment trend. This does not deny regional anomalies or past changes in magnetic-pole drift speed. The measured/derived/reference meaning of each layer and time axis is shown on screen.

## Earth Ahead — official future forecasts

**The main development priority is real-time measurements and near-future predictions; the historical atlas is retained but not currently being expanded.** The header button **Future forecast**, keyboard `P`, or the **NEXT 72 HOURS** panel in the right sidebar opens the new forecast cockpit.

The app fetches NOAA SWPC's independently published products directly into the browser. It does **not** generate hypothetical tomorrow's Bz, magnetic-pole movement or 3D magnetosphere:

| Lead horizon | What visitors can see | Source | Evidence type |
| --- | --- | --- | --- |
| ~30–90 minutes | Measured L1 solar wind plasma, density, IMF Bz and simple estimated travel to Earth | [NOAA real-time L1](https://www.swpc.noaa.gov/products/real-time-solar-wind) | Actual upstream measurements + uncertain propagation estimate |
| ~30 minutes | OVATION auroral-oval probability and timestamp | [NOAA 30-minute aurora](https://www.swpc.noaa.gov/products/aurora-30-minute-forecast) | Physical/statistical short-term **forecast**, not a real sky camera |
| 3-hour bins, ~3 days | NOAA published Kp values, **explicitly separated into observed / estimated / predicted** | [NOAA Kp forecast JSON](https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json) | Official forecaster product; no issue time in this JSON, only browser fetch time |
| 3 days | NOAA published **daily geomagnetic storm probabilities** (active, minor, moderate, strong–extreme) with **bulletin issue UTC** | [NOAA 3-day geomag bulletin](https://services.swpc.noaa.gov/text/3-day-geomag-forecast.txt) | Official issued probabilities, not probabilities reverse-engineered from Kp |
| In effect now | **NOAA-issued warnings and watches** with validity windows (extensions and cancellations applied; newest geomagnetic watch supersedes older ones), plus threshold **alerts** from the last 24 h. Shown in the sidebar, as a pill on the globe on phones, and at the top of the forecast panel | [NOAA alerts JSON](https://services.swpc.noaa.gov/products/alerts.json) | Official issued messages, never inferred from predicted Kp; a failed fetch reads "not an all-clear" |
| 3 days | **S1+ solar radiation storm** and **R1–R2 / R3+ radio blackout** probabilities with bulletin issue UTC and NOAA's rationale | [NOAA 3-day forecast](https://services.swpc.noaa.gov/text/3-day-forecast.txt) | Separate G/S/R scales; flare and radiation odds are never derived from Kp |
| ~4 days ahead (+ ~2.5 days of hindcast) | **WSA–Enlil modelled solar wind at Earth**: speed, density, dynamic pressure and the model's CME-material tracer, with NOAA's **measured L1 plasma laid over the past part of the run** and a live hindcast error (speed/density bias and MAE). Magnetopause standoff is shown for two stated Bz values (0 and −10 nT), not predicted | [NOAA WSA–Enlil time series](https://services.swpc.noaa.gov/json/enlil_time_series.json) | Physics model output. Enlil does not model CME internal field, so **no Bz forecast is shown**; CME timing depends on forecaster-inserted cones; NOAA rewrites the file every few minutes, so its Last-Modified is shown only as "file last rewritten"; the model run time is not stated in the file |
| Each CME, until it arrives | **CME arrival ensemble**: every independent method's arrival call from NASA CCMC's CME Scoreboard, each with its own error bar, the ensemble median and spread, NOAA Enlil's tracer window on the same strip, and a **track record** scoring each method against the shock actually observed at L1 | [CCMC CME Scoreboard](https://ccmc.gsfc.nasa.gov/CMESB-Earth/) via our hourly archive | Community predictions as submitted; CCMC's own average/median entries are kept out of the member list; the spread is shown, never collapsed into one "official" time |
| 27 days | Daily highest Kp, Ap and F10.7 outlook with issue timestamp; deliberately separate longer-range tab | [NOAA 27-day outlook](https://services.swpc.noaa.gov/text/27-day-outlook.txt) | Lower-resolution/less reliable outlook, **not** a daily 3D magnetic-field forecast |

If a product fails to load or expires, it is visibly unavailable or marked outdated. There are **no invented forecast values** or assumed confidence intervals. The "G1–G5" indicator is derived from NOAA's **predicted Kp** thresholds and is explicitly *not* an issued official watch or warning. Open [NOAA SWPC](https://www.swpc.noaa.gov/) for safety-critical decisions.

All plots show UTC and source provenance. The 4D historical atlas continues to work, but predicted geomagnetic activity is **not projected onto the 3D Shue magnetopause geometry** without the required forecast wind/IMF inputs. See `src/lib/space/forecast.ts`, `src/lib/space/ops.ts` (issued products and S/R odds), `src/lib/space/enlil.ts` (model parsing, CME windows and hindcast skill), `ForecastCenter.tsx`, `OfficialProducts.tsx`, `SolarWindAhead.tsx` and their unit/browser tests. Parser tests run against real NOAA products saved in `src/lib/space/fixtures/`; the Enlil hindcast score is checked against an independent calculation on the same data.

## Arrival Intelligence: measured solar wind that has not yet reached Earth

The **first tab** of *Incoming & Future* (`P`) is an interactive NOAA L1 → Earth arrival outlook. The dashboard also shows the next predicted arrival prominently alongside official 72-hour Kp forecasts.

- Uses **real 1-minute spacecraft measurements** of solar-wind speed, proton density, and matched GSM IMF Bz. Solar-wind travel time is estimated by `1,500,000 km / measured speed`; each sample gets its own *nominal* Earth-arrival UTC. Only genuinely unarrived samples appear. Input age and independent source links are shown.
- Shows pressure, matched Bz, and an optional **Shue (1998) empirical magnetopause standoff radius** from those measured inputs. **If Bz was not observed, the forecast-mode Shue estimate is absent**, never silently substituted as zero.
- An interactive timeline is time-ordered by estimated arrival, color-coded for measured southward Bz, and sampled into five-minute display buckets. The downloadable CSV preserves **every** eligible one-minute input and evidence/source timestamps.
- Click **Preview** for a scientifically labeled *upstream advection scenario* rendered on the actual 3D magnetopause. The planet's current live telemetry stays unchanged; the aurora nowcast is hidden in preview to avoid mixing times. **Return live geometry** restores the measured/current magnetopause, and a preview ceases automatically once its nominal arrival has passed.
- Freshness gates distinguish live source from stale/missing upstream products. A stale preview cannot be initiated. The advection method does not solve tilted shock fronts, CME propagation, variable L1 spacecraft distance, magnetic-field evolution during transit, or uncertainty-calibrated arrival distributions. Its 130-minute horizon is limited to *already measured* upstream plasma, not a 130-minute speculative solar forecast.

**Important:** This is not NOAA's official CME arrival model, not a future 3D MHD reconstruction, not a valid prediction of ground-level Kp from Bz alone, and not a promise that the nominal arrival will be exact. The broader *next 72 hours* and *27 days* tabs continue to use the actual NOAA-issued forecasts.

## Forecast accountability: immutable public NOAA prediction receipts

**Forecast skill is an experiment, not a marketing confidence number.** The new *Forecast Receipts · Verification* tab in **Incoming & Future** uses a source-linked, publicly auditable forecast ledger, rather than judging yesterday's forecast from today's rolling NOAA graph (which would leak the answer).

A new [GitHub Actions collection workflow](.github/workflows/forecast-ledger.yml) uses a dedicated public [`forecast-ledger` branch](https://github.com/Svyable/magnetosphere/tree/forecast-ledger) to record NOAA Kp predictions **every six hours** (subject to scheduled-run delays and network availability). Each receipt preserves the exact Git commit, our retrieval UTC, the future 3-hour Kp values *then* marked `predicted`, and the latest already-observed Kp known at collection for a **no-change persistence baseline**. Later runs record NOAA rows marked `observed`, **never** interim `estimated` values, append revisions, and match by target three-hour bin.

The publicly accessible [`summary.json`](https://raw.githubusercontent.com/Svyable/magnetosphere/forecast-ledger/forecast-ledger/summary.json) is recomputed from the archive. It reports the NOAA forecast's mean absolute Kp error (MAE), signed bias, Kp≥5 hit/miss/false-alarm counts, persistence benchmark, and example target/forecast/verification receipts for lead-time groups **0–6, 6–24, 24–48 and 48–72 hours**. Each target counts once per lead bucket. The dashboard shows **insufficient evidence** for under 20 verified target periods and no skill until observations mature; the public Git branch ensures a traceable record rather than retroactively selected examples.

**Limits:** The NOAA 3-day Kp JSON does **not** include an independent forecast-issued timestamp. Our GitHub runner **retrieval UTC** is the only issuance proxy, accurately labeled. NOAA's later `observed` rows can be revised and are not independent final ground truth. MAE is *not* a probability; deterministic Kp is not a calibrated storm likelihood. This does not yet verify L1 shock arrival times or CME forecasts. Correlated lead buckets, sparse storm events, and missed GitHub schedule runs constrain conclusions. The ledger needs days to build an initial sample, and the initial empty state is intentional.

The archive job requests write access only to push *public source data* to `forecast-ledger`, not main. It runs only for trusted main pushes, scheduled runs, or explicit owner dispatch; no pull-request code gets a write token.

## Four forecast navigation and decision-support upgrades

These features intentionally sit on top of NOAA-published predictions; they do not create new space-weather forecasts.

1. **Predicted storm windows:** *Incoming & Future → Now → 72h* groups consecutive **NOAA-predicted** three-hour Kp ≥ 5 bins into start/end/peak windows with G1–G5 **threshold mappings**. Estimated and observed slots do not enter this projection. Missing forecast data, gaps between slots, and stale retrievals are reported instead of guessed away. These are **not official NOAA-issued watches or warnings**.
2. **Save/compare a forecast:** a visitor can explicitly save the currently fetched NOAA predicted Kp slots in *this browser* and compare later fetches for the same target three-hour periods. A comparison distinguishes changed, newly introduced, and elapsed/removed slots. It does not calculate actual forecast skill or claim a server-side notification service; use the independent public Forecast Receipts ledger for later Kp observations. Browser storage can be cleared.
3. **UTC / local time:** choose UTC or your browser's local timezone for the detailed three-hour Kp timeline and storm windows; local display uses the browser's real timezone and daylight-saving rules. Daily geomagnetic probabilities and 27-day outlook rows remain **UTC calendar days**; source issue and fetch stamps remain UTC. The preferred display mode is remembered.
4. **Shareable forecast deep links:** *Copy link to forecast view* preserves the camera/layers and opens the same forecast tab via `forecast=incoming|72h|verify|27d`, with optional `storm=<UTC epoch milliseconds>` for a specific selected projected storm window and `clock=local` display mode. A shared event that disappears from the latest source shows a transparent notice rather than inventing it. Links intentionally fetch NOAA again, so the values may change after sharing.

Unit tests cover contiguous and gapped storm windows, provenance, saved snapshots with no overlapping target periods, daylight saving changes, URL parsing and restoration. Real browser smoke validates controls, deep-link reload, saved comparison and unavailable-source behavior.

## Earth Mission Lab — five source-aware public utilities

Use **Mission Lab** in the top bar (or press `M`). The five panes deliberately separate measurements, NOAA models, hypothetical analysis and downloaded evidence.

1. **Aurora at a Point:** provide geographic latitude/longitude or pick the same point in the existing Field Explorer. Fetch the **full** NOAA OVATION grid including genuine zero-valued cells (loaded only when this pane opens); locate the nearest sampled model cell and strongest cell within 1,000 km. Report exact model source/forecast UTC and source freshness. An approximate solar elevation at forecast time distinguishes daylight/twilight/darkness. OVATION grid values are **not** independently calibrated probabilities of a person's seeing aurora, and neither cloud, light pollution, nor mountains are included. NOAA notes bright aurora can be visible from a distance ([product documentation](https://www.swpc.noaa.gov/products/aurora-30-minute-forecast)). Invalid/missing grid never silently becomes a zero.
2. **Shue What-If Lab:** pressure 0.2–30 nPa and GSM Bz −25 to +25 nT feed the published empirical [Shue et al. 1998](https://doi.org/10.1029/98JA01103) subsolar boundary model, with optional comparison against a *recent* fully paired NOAA L1 sample. **Preview what-if geometry** reuses the 3D globe but displays a conspicuous **HYPOTHETICAL MODEL — NOT OBSERVED / NOT FORECAST** banner and an immediate return to measured geometry. No simulated Kp/aurora/CME predictions are claimed.
3. **Upstream Event Patterns:** a transparent exploratory instrument shows NOAA L1 1-minute intervals with a measured 10-minute compression pattern (pressure mean ≥1.6× and ≥1.2 nPa above previous 10 minutes) or at least 8 minutes of matched GSM Bz ≤ −5 nT within a 10-minute interval. Repeated detections are grouped, sample UTC and source freshness remain visible. This **is not an official shock detection or geomagnetic warning**, and no detected pattern or its absence establishes future Kp. Missing/sparse data are not silently interpreted as quiet weather.
4. **Portable Evidence Brief:** produce a browser-only Markdown report with current valid L1 speed/density/Bz, derived pressure, latest source-labelled Kp, highest source-labelled future Kp (only from recent NOAA forecast retrievals), timestamps, explicit missing-data messages and original links. Copy the report or download `.md` with no login, account, server upload or continuous monitoring implied.

5. **Earth Receipts — ground stations:** select **Boulder (BOU), Fredericksburg (FRD), Sitka (SIT), or Honolulu (HON)** to load actual USGS one-minute horizontal magnetic intensity (H, nanotesla) for the past 24 hours, using the [official USGS geomagnetism data service](https://www.usgs.gov/tools/web-service-geomagnetism-data). The plot preserves missing-data gaps and subtracts only its **first valid sample** as a visual reference. Scrub observed minutes or export source-stamped readings as CSV. A last-hour raw H range appears only with adequate minute coverage; current status requires a measurement newer than 20 minutes. These values are **not** quiet-day-corrected, a local K-index, global Kp, geoelectric-field hazard, or an independently verified L1→ground causal connection. USGS variation readings are preliminary and can be revised. Browser CORS or station outages show explicit unavailability with a link to the exact source query; no substitute readings are invented.

**Privacy and science:** No location is inferred or requested from GPS; a visitor enters coordinates manually, which are reflected in the existing globe/Field Explorer share URL. Local NOAA grid sampling is a model lookup, not a real-sky observation. Every tab presents assumptions and direct official-source evidence, with strict scientific unit tests and mobile/browser regression checks.

## Major-event Sun → Earth replay

Mission Lab → **Major events · Sun → Earth** presents curated, source-linked stage-by-stage histories for the March 1989 Québec outage, July 2000 Bastille Day storm, October 2003 Halloween storms, March 2015 St Patrick’s Day storm, February 2022 satellite-drag event, and May 2024 G5 storm. Select an event, advance through dated stages, or jump directly to a phase. Each stage links to NASA or NOAA background and identifies whether it represents solar activity, transit, Earth disturbance, or an observed impact.

**Scientific boundary:** These are historical narrative timelines, not recovered one-minute instrument streams, precise CME propagation calculations, a continuous 3D simulation, or an operational prediction. Some markers are day-resolution, and the 2003 and 2024 episodes involve multiple eruptions. Stage selection intentionally does not alter live telemetry or the present-day globe.

### Historical source-data library

Each replay links to candidate primary data archives rather than fabricating event samples. NASA [OMNIWeb](https://omniweb.gsfc.nasa.gov/ow.html) covers near-Earth solar wind since 1963 (hourly), with [high-resolution OMNI](https://omniweb.gsfc.nasa.gov/ow_min.html) since 1981. [GFZ Kp](https://kp.gfz.de/en/data) spans 1932 onward; [USGS observatory service](https://www.usgs.gov/tools/web-service-geomagnetism-data) offers station-dependent magnetic field readings; [NOAA NCEI flare reports](https://www.ncei.noaa.gov/products/space-weather/legacy-data/solar-flares-events) cover historical flare observations; and [ISGI](https://isgi.unistra.fr/data_download.php/indices_kp.php) provides additional indices with coverage gaps. The application explicitly labels these as **archive discovery links, not downloaded or verified event-specific data**. No continuous historical trace is shown until timestamped measurements are fetched, quality-checked, and accompanied by provenance.


### Synchronized historical near-Earth replay (NASA OMNI + GFZ Kp)

The major-event replay now includes a **shared UTC observation cursor**. Selecting a narrated milestone places the cursor at noon UTC on the milestone's date; visitors can then scrub by hour across the full event interval. Noon is a navigational default, **not a measured CME arrival timestamp**.

NASA's [CDAWeb HAPI](https://cdaweb.gsfc.nasa.gov/hapi) serves two 5-minute historical series: `BZ_GSM` (nT, geocentric solar-magnetospheric coordinates) and `flow_speed` (km/s). For March 1989 the replay requests `OMNI_HRO_5MIN`; for 2000–2024 it requests `OMNI_HRO2_5MIN` (which uses definitive Wind/SWE plasma). HAPI reports a time-series dataset with source-specific fill values; the application validates both metadata and data bounds, respects gaps and rejects invalid samples. The time tags are **solar-wind measurements shifted to the nose of the Earth's bow shock**, not Sun-to-Earth travel times or directly observed solar activity.

The 3-hour definitive **GFZ planetary Kp** chart uses the *same UTC cursor* but maintains its separate cadence. Its six source-verified datasets are committed under `public/data/event-kp/`, because GFZ's historical JSON API does not allow direct cross-origin browser retrieval. OMNI traces never interpolate across missing source records or convert wind readings into Kp. There is no assumed one-to-one CME association, and the 3D globe remains live rather than showing a falsely reconstructed historical magnetosphere.

**Availability / verification:** The unit tests and browser smoke use deterministic fixtures, not fictitious production telemetry. Live-browser HAPI reachability and CORS are separately recorded in CI diagnostics; NASA or GFZ may block cross-origin access or return no valid records. A failure displays an explicit unavailable state with a direct original source link. A true historical data cache or server-side fetch can be added only after provenance and licensing are documented.

Source documentation: [NASA OMNI high-resolution guide](https://omniweb.gsfc.nasa.gov/html/HROdocum.html); [HAPI 2.0 service](https://cdaweb.gsfc.nasa.gov/hapi); [Version 2 OMNI dataset descriptor](https://spase-metadata.org/NASA/NumericalData/OMNI/HighResolutionObservations/Version2/PT5M); [GFZ Kp archive](https://kp.gfz.de/en/data).

### Historical GFZ Kp static receipts and refresh procedure

The replay ships **376 definitive 3-hour Kp bins** across six fixed event windows. These were retrieved on November 22, 2026 from the official [GFZ JSON API](https://kp.gfz.de/en/data) using `scripts/snapshot-event-kp.mjs`. Each JSON file records the original bounded source URL, UTC collection time, CC BY 4.0 attribution, expected coverage, and the UTC start timestamp and Kp for each bin.

A GitHub Actions workflow, `.github/workflows/event-kp-snapshot.yml`, checks the source independently and exports all six records as build artifacts. To refresh, run `bun scripts/snapshot-event-kp.mjs` from a network-enabled environment, review the JSON changes and provenance, and commit them through normal CI. **The workflow does not silently rewrite deployed historical measurements.**

The client uses the site's own `/data/event-kp/<event>.json` assets, strictly verifies the expected event identity, window, source URL, license, timestamp cadence and coverage, and refuses invalid snapshots. No third-party CORS proxy or synthetic fallback is involved. The original GFZ source query remains linked for independent review.

The browser smoke suite includes a deterministic near-complete Kp fixture with an intentionally missing bin, verifying that missing data stays missing; production uses the separately committed actual GFZ records. NASA OMNI continues to load from CDAWeb/HAPI at runtime.


### May 2024 — USGS observatory measurements under the same UTC cursor

The May 2024 replay now adds real **USGS quasi-definitive horizontal magnetic field H** observations for **Boulder (BOU), Fredericksburg (FRD), and Sitka (SIT)** between **May 10 00:00 and May 13 00:00 UTC**. The USGS service is requested with `elements=H`, `sampling_period=60`, `type=quasi-definitive`, and `format=json`. Source files are frozen in `public/data/may-2024-ground/`, each with a complete original source URL, retrieval time, station code, processing level, and observed five-minute samples selected directly from the original one-minute records. The operation is reproduced by `scripts/snapshot-may-2024-ground.mjs` and independently checked in `.github/workflows/may-2024-ground-snapshot.yml`.

**Source-verified coverage (May 10–13, 2024):**
- Boulder: **864/864 five-minute timestamps**, **4320/4320** valid one-minute samples.
- Fredericksburg: **844/864 five-minute timestamps**, **4219/4320** valid one-minute samples; 20 missing five-minute timestamps remain explicit gaps.
- Sitka: **864/864 five-minute timestamps**, **4317/4320** valid one-minute samples. Some other one-minute observations were absent even though the selected five-minute records are complete.

USGS initially returned **no definitive readings** for Boulder during this interval. We verified that its **quasi-definitive** channel instead returns a complete record. Honolulu returned no usable quasi-definitive readings and was excluded rather than presented as an incomplete or differently processed comparison. Data-processing status must remain visible in the interface; quasi-definitive must never be described as definitive.

The displayed **ΔH** is measured H minus the median of the earliest six hours of the *same station's* source record, not a physical zero field, regional quiet-day reference, planetary Kp, Dst, or a measurement of geomagnetically induced current. A five-minute sample here is a **real observed sample** picked from the one-minute series, **not a five-minute average or interpolation**. NASA OMNI, GFZ Kp, and USGS H stay distinct datasets with different physical meanings and time resolution.

Evidence/context: [USGS May 10, 2024 magnetic disturbance](https://www.usgs.gov/programs/geomagnetism/science/may-10-2024-magnetic-disturbance-peak-dst-351-nt); [USGS official data service](https://www.usgs.gov/tools/web-service-geomagnetism-data); [GIC-related observations during the May 2024 storm (Space Weather, 2026)](https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2025SW004758).


## 24/7 Space Weather Broadcast · OBS browser source

The observatory now has a **dedicated television-safe presentation mode** for an always-on YouTube stream, digital signage, or a live event backdrop. It runs at the existing site URL and uses the *same official NOAA data providers* without exposing the full interactive dashboard's controls.

**Capture URL:** `https://svyable.github.io/magnetosphere/?broadcast=1`

**OBS setup:** Add a Browser Source, paste the URL, set **width 1920 / height 1080**, choose **30 fps** (60 fps only after confirming GPU stability), then use a standard 1920×1080 canvas. The broadcast mode contains no audio track or copyrighted music; add independently licensed or original sound in OBS if desired. **The page is not itself a YouTube livestream encoder, scheduler, audio engine, or streaming host.** A continuously running OBS/encoder and stable machine/network connection are still required.

The broadcast is laid out for legibility at video resolution rather than for mouse interaction: a slowly orbiting 3D magnetosphere with live NOAA L1 wind speed, GSM Bz, planetary Kp, measurement timestamps and four-hour trend traces; a UTC clock; rotating explanatory science cards; aurora nowcast status; an explicit empirical-model or reference-geometry label; and a direct invitation to explore the full interactive observatory. It is deliberately not an alarm feed, a weather-warning replacement, or a claim that the schematic field lines were measured.

Useful source variants (all stay on the same publicly hosted root URL):

| Query | Production use |
| --- | --- |
| `?broadcast=1` | Primary widescreen, slowly rotating Earth close-up |
| `?broadcast=1&shot=global` | Wide magnetopause and Earth-in-context view for a second OBS Browser Source |
| `?broadcast=1&shot=tail` | Magnetotail overview for a second OBS Browser Source |
| `?broadcast=1&shot=arctic` | High-latitude view (model/reference context) |
| `?broadcast=1&motion=off` | Still-camera / reduced-motion broadcast |
| `?broadcast=1&quality=low` | Lower rendering cost for constrained GPUs |
| `?broadcast=1&safe=1` | Temporary title-safe boundary overlay for crop/OBS calibration; **remove before going live** |

**24/7 safety/operating notes:**

- Wind and magnetic-field readings are reported only if their NOAA source timestamps are within ten minutes of the UTC clock; Kp uses an age window of six hours because it is a three-hour index. Missing or stale data are **not** replaced by the previous number. A source-status pill and each metric's age remain visible.
- The Shue magnetopause uses valid L1 measurements whose estimated propagation has arrived. Without timely drivers it displays a **labeled reference model** rather than pretending the boundary is observed in real time.
- NOAA OVATION is a **probability nowcast**, not a photograph of auroras; if unavailable, the globe layer is hidden and the source state says so.
- Story cards rotate every 32 seconds without audio or alarms. A southward Bz or storm-level Kp may change the relevant card only when the underlying reading is current; a Kp value is **not** represented as an issued SWPC alert.
- Use an OBS/OS watchdog, uninterrupted power where practical, and an external encoder health check. This view is designed to degrade honestly when NOAA data fail, not to guarantee uninterrupted streaming or automatically recover a crashed browser/GPU process.
- Use the browser test screenshots in the GitHub Actions `magnetosphere-browser-smoke` artifact to check 1920×1080 framing and stale-source behavior. The broadcast's graphical orbit is illustrative and its particle drift is **not scaled physical travel**.


### Broadcast upgrade: official NOAA watch / warning ribbon

The broadcast now monitors [NOAA SWPC's actual issued products](https://www.swpc.noaa.gov/products/alerts-watches-and-warnings) through the existing validated `alerts.json` pipeline. A compact source-attributed ribbon appears under the UTC clock with a clickable NOAA product page.

Priority is **current, non-cancelled, non-superseded warnings** within their validity windows, then **issued future watches**, then **threshold alerts issued in the previous three hours**. These categories mean different things and are labeled accordingly: a watch is a forecast; a recent alert describes a past observed threshold; neither is inferred from the Kp or Bz number displayed elsewhere. The issued UTC time comes from NOAA's product. When no current watch or warning is found, the site says so *only for the fetched feed*—not as an all-clear.

If the products fail to load or the last successful download is over 10 minutes old, the ribbon switches to **"NOAA ISSUED-PRODUCT FEED UNAVAILABLE"** and suppresses any prior alert text. Avoid placing automated weather-warning sounds, emergency sirens, or unrelated alerts on the OBS scene.

The telemetry display also adds a **nominal L1-to-Earth transit time** (based on the live measured upstream wind speed). This value is a basic propagation estimate, **not a verified CME arrival time or a promise about when a geomagnetic storm will begin**. NOAA's official alerts page is the authoritative source for alerts and warnings.


### Viewer-first 24/7 production: automated camera director and readable destination

The default `?broadcast=1` source now automatically cycles **Earth close-up → full magnetopause → magnetotail → Arctic** every **six minutes**, with a brief soft-dark scene fade to hide abrupt WebGL camera cuts. All views show the *same current sources*, not historical reconstructions or synthetic changes in space weather. The rotating explanatory cards continue independently.

A fixed `shot=earth|global|tail|arctic` query takes precedence for a camera that never cuts automatically. Operators can override this with `director=1`, or disable the tour explicitly with `director=0`. `motion=off` or an operating-system/browser reduced-motion preference disables the tour (and visual orbit) even if `director=1`; both are deliberate accessibility controls.

The 16:9 overlay also prints **`svyable.github.io/magnetosphere`** inside the title-safe lower third. That matters because a YouTube viewer cannot click the website's link merely by seeing it in a video frame. Put the same URL in the eventual stream description and pinned comment if those are available.

The automatic director is a **webpage feature**, not a YouTube stream switcher or recorder; an actual 24/7 broadcast still needs a long-running capture/encoder system.

## Event Portals — guided historical chapters

Mission Lab → **Major events · Sun → Earth** now presents a chapter-based Event Portal, beginning with May 2024: *Anatomy of a solar storm*. Each chapter has a static conceptual illustration, a dated source-linked narrative and an explicit evidence boundary. The distinct same-day milestones are individually selectable via the chronology (no overlapping date-positioned buttons). The existing NASA OMNI, GFZ Kp and USGS plots retain their shared UTC observation cursor; the artwork never drives telemetry, reconstructs an event-specific field or changes the live globe. No new dependencies, external imagery, or animation are required. Browser smoke checks chapter navigation and the same-day cursor convention.


## Scientific mission workspaces

The left rail's **Live mission** selector configures camera and layers together. Selecting a mission explicitly returns to the current clock, exits historical replay and hypothetical scenarios, and does not change any measurements, physical model, accessibility preference or warning threshold. Manual layer changes remain possible; the preset is then identified as custom. Existing share links retain their camera and layer meanings. Short links such as `?mission=grid` select a mission when explicit camera/layer parameters are absent.

| Mission | Science | Dedicated OBS browser source |
| --- | --- | --- |
| Earth overview | Original Earth close-up and broad context | Existing `?broadcast=1` automatic tour |
| Magnetosphere | L1 inputs, Shue empirical boundary, schematic geometry | `?broadcast=1&mission=magnetosphere` |
| Aurora | OVATION forecast and IGRF-14 magnetic poles | `?broadcast=1&mission=aurora` |
| Core field | IGRF-14 surface main field and SAA | `?broadcast=1&mission=geomagnetic` |
| Geoelectric field | NOAA/USGS EMTF modeled ground electric field over CONUS | `?broadcast=1&mission=grid` |
| Orbital instruments | GOES magnetometers and empirical boundary | `?broadcast=1&mission=geo` |

Use each query on the same deployed base URL. Dedicated OBS missions keep a fixed camera and override the automatic director; ordinary broadcast URLs are unchanged. Only the grid and orbital sources request their corresponding extra public feeds. The grid source suppresses maps more than 20 minutes old (or future-dated beyond clock tolerance); the orbital source marks missing, stale or arcjet-flagged readings as no-data rather than inventing a magnetic condition. The live L1 telemetry remains separate from local/model quantities. Source failure, unavailable maps, and reference boundary geometry are explicitly captioned. These are not operational hazard forecasts.

Design-pattern inspiration: [God's Eye View](https://github.com/bilawalsidhu/gods-eye-view), particularly contextual display and fixed camera scenes. Independently implemented in the existing React/Three.js architecture; no upstream source code or third-party datasets copied.


## Ionosphere & RF observatory

Select **Ionosphere & RF** in Live mission, use **Ionosphere maps**, or press **R** (Esc closes). The independent panel displays unaltered NOAA SWPC source images, with the printed source UTC, legend and model attribution intact. Its open state is shareable via `rfPanel=1`.

- [GloTEC](https://www.swpc.noaa.gov/products/glotec): global Atlantic/Pacific TEC and modeled GPS L1 range error, TEC anomaly against the 30-day median, and F-region observation coverage. The model assimilates ground GNSS and space-based radio occultation; regions without observations depend on its background model. TEC is not an actual receiver position error or an outage report.
- [D-RAP](https://www.swpc.noaa.gov/products/d-region-absorption-predictions-d-rap): global highest frequency affected by 1 dB absorption; north/south polar maps use a different 10 dB threshold. These are model results, not measurements of individual radio links.

No image is reprojected or presented as a calibrated 3D electron-density field. Only the selected image is requested, on panel open or selection, manual retry, and every five minutes while visible. A request that fails or exceeds 20 seconds is explicitly unavailable; no prior map is silently retained. Image receipt time is separate from the printed product UTC, which is not automatically parsed or freshness-validated. Consult the original time and coverage before interpreting the map.

The interactive panel also includes a **Receiver observatory · instrument capability** disclosure. Compare any positive frequency (MHz) or the HF, GPS L1 and 2.4 GHz presets against the bare ESP32-C6/S3 tuning ranges reported by [Keven Crick's ESP32 Space Observatory](https://github.com/Keven-Crick/esp32-space-observatory/blob/58b5a36f560e65d422c4c4c83788bf1dd6cf8c73/README.md). These ranges are not guaranteed reception or a measurement of TEC, field strength or GPS delay. [ListenToSpace](https://listentospace.com/#stations) provides its own public station view via an external link; no receiver data, location, credentials or logs are fetched or transmitted by Magnetosphere, and no GPL source is copied. The fixed OBS view deliberately omits these interactive controls.

Dedicated OBS source: `?broadcast=1&mission=ionosphere&rf=tec`. Supported fixed map IDs: `tec`, `tec-pacific`, `anomaly`, `coverage`, `drap`, `north`, `south`. The source uses a 2D product panel instead of allocating a WebGL globe, while retaining the independent L1 telemetry and NOAA issued-product ribbon. Existing broadcast configurations are unchanged.

Next scientific gate: validate raw GloTEC GeoJSON schema, timestamp, coverage and geographic registration against NOAA reference products before implementing native globe layers or location-based numerical inspection. Do not infer freshness from a successful latest-image request.


## Orbital instrument inspector

In the Orbital instruments mission, select **Inspect GOES instruments** or click a GOES marker on the globe. Switch between GOES-18 and GOES-19, inspect accepted Hp, He, Hn and total field (nT), the source sample UTC, and the NOAA-published longitude. Positions are reference geostationary slots, not precise tracked ephemerides. The same quality policy applies to the interactive globe, Grid & GEO panel, and OBS orbital mission: stale, future-dated, arcjet-flagged or conflicting duplicate readings are not classified as current. Identical retransmissions do not count as additional minutes for a possible dayside crossing. Positive dayside Hp is not proof of the global boundary position.

The public-feed audit additionally captures a bounded GloTEC source schema sample in `glotec-schema-probe.json` and logs it. This is discovery evidence only, not a certified numerical parser or a scientific timestamp check. No GloTEC geographic overlay is drawn until the source schema, units, time and coverage have been verified.


## Directional geoelectric observatory

The Geoelectric field mission now renders sparse horizontal arrows using the NOAA/USGS EMTF model's Ex (geographic north) and Ey (geographic east) components. Color and arrow length are bounded logarithmic encodings, not physical path lengths. One batched line geometry is used for the arrows; the existing scalar map remains intact. The same renderer is used by the dedicated OBS grid source.

In Grid & GEO, the local inspector accepts geographic latitude, east-positive longitude and a conductor bearing clockwise from true north. It reports the nearest published grid point within 40 km, components, magnitude, true bearing, signed local field projection, source quality flag and magnetometer distance. No extrapolation or interpolation is performed. The local projection Ex cos(bearing) + Ey sin(bearing) is not an induced-current or network-voltage calculation. A future network calculation would require field integration along documented conductor paths and electrical network models. Zero magnitude has no direction. The current map is suppressed if older than 20 minutes or future-dated beyond one minute. The interactive globe also suppresses present-day GOES and ground electric fields during hypothetical or incoming scenarios.

References: [NOAA/USGS EMTF model](https://www.swpc.noaa.gov/products/geoelectric-field-models-1-minute), [NRCan geoelectric components](https://www.spaceweather.gc.ca/data-donnee/geo-i-en.php). The field is modeled from magnetic observations and transfer functions, not directly measured everywhere; station distance is context rather than a calibrated confidence interval.

The GloTEC audit follows the newest valid NOAA index entry whose timestamp agrees with its allowlisted filename and records a bounded sample of the actual GeoJSON payload. Schema evidence alone does not establish scientific validity; native TEC mapping remains gated on confirmed data semantics.


## Native numerical GloTEC observatory

The Ionosphere & RF mission now selects the numerical **Ionosphere TEC** layer, with the original NOAA images still accessible using Ionosphere maps or R. The NOAA rolling index points to timestamped GeoJSON files. The parser validates the filename/index/file UTC, product identity, units and exact 72 × 72 geographic center grid (5° longitude × 2.5° latitude) observed in the [source audit](https://github.com/Svyable/magnetosphere/actions/runs/48706557375). Duplicate or unregistered cells reject the product; invalid TEC cells remain transparent. Values beyond the observed metadata bounds are not substituted. The globe uses a fixed 0–100+ TECU scale with nearest texture filtering. The thin surface overlay is a display offset, not the physical altitude of the ionosphere.

Click the globe or use Inspect numerical TEC to inspect the containing source cell, vertical TEC, F2 peak altitude, peak electron density, raw quality flag and calculated first-order vertical GPS L1 group delay (40.3 × TEC / f², TEC in electrons/m², frequency in Hz). This is a model-based range delay, not position error, signal loss or observation confidence. Raw anomaly units and quality flag meanings are not inferred. Original NOAA coverage and anomaly images remain available. Model time is independent of L1 plasma, GOES and ground E-field time. Numeric display expires at 45 minutes (local policy allowing product publication latency), and is suppressed on the historical/scenario globe. A failed refresh is labeled separately.

Use `?broadcast=1&mission=ionosphere&rf=native` for the optional native globe OBS source. Previous 2D image broadcast URLs retain their behavior and do not allocate WebGL. Numeric requests are on demand only. Tests use synthetic grids and one audited source sample; the live source audit now executes the actual parser. Structural validation is not an independent scientific accuracy or visual-registration certification. Source: [NOAA GloTEC](https://www.swpc.noaa.gov/products/glotec).


The inspector additionally reports the valid-area-weighted mean TEC, fraction of Earth's surface represented by valid numerical cells, and the highest valid source cell. Latitude bands are integrated using their spherical area (not a simple mean of all grid cells). Numerical coverage is not GNSS observation coverage. Automated Three.js raycasts check UV-to-cell registration at selected points in both hemispheres, including near-polar and seam-adjacent cells; visual comparison with the official source imagery remains a separate validation step.

### Sun → L1 → Earth · Event Passport

Open **Event Passport** in the header for a common readout time with source-specific UTC timestamps. The three stops are independent context, with no inferred flare-to-wind association. The nominal transit uses 1,500,000 km divided by measured speed. At 500 km/s the control is 3,000 seconds. Stale, future, missing and failed plasma inputs suppress timing. The 0–6 h Kp record uses archived retrieval lead and later NOAA observed periods, without assigning a timing confidence to L1.

**Copy snapshot link** embeds a versioned, unsigned set of numeric readings, source failure flags, selected stop and aggregate score in the event query parameter. The standalone viewer makes no live feed requests. Anyone can author a link. **Save JSON** preserves the inputs, units, source URLs and calculation for independent inspection. Source endpoints are rolling products and the link is not an authenticated archive of raw responses.
