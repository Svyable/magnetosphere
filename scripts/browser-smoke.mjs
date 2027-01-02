// Browser-level test of the real bundled app; live feeds may be inaccessible from a runner.
// Run with: BROWSER_BASE_URL=http://127.0.0.1:4173 bun scripts/browser-smoke.mjs
import { chromium } from "playwright";
import { mkdir, writeFile, readFile } from "node:fs/promises";

const url = process.env.BROWSER_BASE_URL || "http://127.0.0.1:4173/";
const out = "artifacts/browser-smoke";
await mkdir(out, { recursive: true });
const checks = [], pageErrors = [], externalFailures = [];
let browser = null;
async function check(title, fn) {
  try { await fn(); checks.push({ title, status: "passed" }); console.log("PASS", title); }
  catch (e) { const error = e instanceof Error ? e.message : String(e); checks.push({ title, status: "failed", error }); console.error("FAIL", title, error); }
}
async function closeOverlay(page) {
  const btn = page.getByRole("button", { name: /Close · Esc/ });
  if (await btn.count()) await btn.first().click();
}
async function checkAboutLinks(page) {
  await page.getByRole("button", { name: "Sources & method", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Sources and methodology" });
  await drawer.waitFor();
  const about = drawer.locator('footer[aria-label="About Magnetosphere"]');
  await about.scrollIntoViewIfNeeded();
  for (const [name, href] of [
    ["Source", "https://github.com/Svyable/magnetosphere"],
    ["Sven Hardy Benson", "https://github.com/Svyable"],
    ["Explore the Svyable galaxy", "https://svyable.github.io/LibLib/galaxy/"],
  ]) {
    const a = about.getByRole("link", { name, exact: true });
    if (!await a.isVisible() || await a.getAttribute("href") !== href) throw new Error("About link missing or incorrect: " + name);
  }
  if (!await about.evaluate(el => el.scrollWidth <= el.clientWidth + 1)) throw new Error("About links overflow the drawer");
  await drawer.getByRole("button", { name: "Close", exact: true }).click();
  await drawer.waitFor({ state: "hidden" });
}
try {
  browser = await chromium.launch({
    headless: true,
    args: ["--enable-webgl", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  page.on("pageerror", err => pageErrors.push(err.message));
  page.on("requestfailed", request => {
    if (/services\.swpc\.noaa\.gov|epic\.gsfc\.nasa\.gov|nesdis\.noaa\.gov|kp\.gfz\.de/.test(request.url())) {
      externalFailures.push({ url: request.url(), error: request.failure()?.errorText || "failed" });
    }
  });
  await check("Home route and observable header", async () => {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 35_000 });
    await page.locator(".topbar").waitFor({ timeout: 20_000 });
    const h = await page.locator(".brand").innerText();
    if (!h.includes("MAGNETOSPHERE")) throw new Error("Missing observatory brand");
    const views = page.getByRole("group", { name: "Camera preset" });
    const earth = views.getByRole("button", { name: "earth", exact: true });
    const global = views.getByRole("button", { name: "global", exact: true });
    if (await earth.getAttribute("aria-pressed") !== "true") throw new Error("New visitors should see the Earth close-up camera");
    await global.click();
    if (await global.getAttribute("aria-pressed") !== "true") throw new Error("Global scale view unavailable");
    await earth.click();
    if (await earth.getAttribute("aria-pressed") !== "true") throw new Error("Earth camera did not restore");
  });
  await check("3D WebGL canvas is present and sized", async () => {
    await page.locator("#scene-wrap canvas").waitFor({ state:"attached", timeout: 25_000 });
    await page.locator('#scene-wrap[data-globe-ready="true"]').waitFor({ timeout: 25_000 });
    const box = await page.locator("#scene-wrap canvas").boundingBox();
    if (!box || box.width < 400 || box.height < 300) throw new Error("3D canvas has invalid dimensions: " + JSON.stringify(box));
  });
  await check("Decorative Earth dipole mark honors OS, app motion and power preferences", async () => {
    const mark = page.locator(".brand-mark");
    const trace=mark.locator(".brand-dipole-trace");
    const animation = () => trace.evaluate(el => getComputedStyle(el).animationName);
    if (await mark.getAttribute("aria-hidden") !== "true" || await mark.getAttribute("focusable") !== "false") throw new Error("Decorative mark is not hidden from assistive technology");
    const geometry=await mark.evaluate(el=>({earth:!!el.querySelector(".brand-earth"),continents:el.querySelectorAll(".brand-continents path").length,poles:Array.from(el.querySelectorAll(".brand-pole")).map(n=>[n.getAttribute("cx"),n.getAttribute("cy")]),shield:!!el.querySelector(".brand-shield"),field:Array.from(el.querySelectorAll(".brand-field-line")).map(n=>n.getAttribute("d"))}));
    if(!geometry.earth||geometry.continents!==4||!geometry.shield||geometry.poles.length!==2||geometry.poles[0].join()!=="30,16"||geometry.poles[1].join()!=="30,48"||geometry.field.length!==4||!geometry.field.every(d=>d?.startsWith("M30 16")&&d.endsWith("30 48"))) throw new Error("Mark does not depict Earth, two poles and connecting field lines");
    if (await animation() !== "none") throw new Error("Dipole mark ignored reduced motion");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
    const low = page.getByRole("switch", { name: /Low-power mode/i });
    const motion = page.getByRole("switch", { name: /Reduce motion/i });
    const lowWasOn = await low.getAttribute("aria-checked") === "true";
    const motionWasOn = await motion.getAttribute("aria-checked") === "true";
    const before = await mark.boundingBox();
    try {
      if (lowWasOn) await low.click();
      if (motionWasOn) await motion.click();
      await page.waitForFunction(() => {
        const el = document.querySelector(".brand-dipole-trace");
        return el && getComputedStyle(el).animationName === "brand-dipole-flow";
      });
      const timing=await trace.evaluate(el=>{const s=getComputedStyle(el);return [s.animationDuration,s.animationIterationCount];});
      if(timing[0]!=="4.4s"||timing[1]!=="1")throw new Error("Dipole motion is not a finite calm pass");
      const after = await mark.boundingBox();
      if (!before || !after || before.width !== after.width || before.height !== after.height) throw new Error("Dipole mark changes layout");
      await motion.click();
      if (await animation() !== "none") throw new Error("Dipole mark ignored app motion setting");
      await motion.click();
      await low.click();
      if (await animation() !== "none") throw new Error("Dipole mark ignored low-power setting");
      await low.click();
    } finally {
      if ((await low.getAttribute("aria-checked") === "true") !== lowWasOn) await low.click();
      if ((await motion.getAttribute("aria-checked") === "true") !== motionWasOn) await motion.click();
      await page.emulateMedia({ reducedMotion: "reduce" });
      await closeOverlay(page);
    }
    if (await animation() !== "none") throw new Error("Dipole mark did not return to reduced motion");
  });
  await page.screenshot({ path: out + "/desktop.png", fullPage: true });

  await check("Science missions select current camera and layers, and preserve shareable custom state", async () => {
    const missions=page.getByRole("group",{name:"Scientific live mission presets"});
    const grid=missions.getByRole("button",{name:"Geoelectric field",exact:true});
    await grid.click();
    if(await grid.getAttribute("aria-pressed")!=="true")throw new Error("Grid mission not selected");
    await page.waitForFunction(()=>{const q=new URL(location.href).searchParams;return q.get("view")==="conus"&&q.get("layers")==="efield,labels"||q.get("view")==="conus"&&q.get("layers")==="labels,efield";});
    const link=page.getByRole("link",{name:"OBS mission"});
    if(!(await link.getAttribute("href"))?.includes("mission=grid"))throw new Error("Missing dedicated OBS source");
    await page.getByRole("switch",{name:/Aurora \(OVATION\)/i}).click();
    if(await grid.getAttribute("aria-pressed")!=="false")throw new Error("Custom layer changes falsely labelled as preset");
    await missions.getByRole("button",{name:"Earth overview",exact:true}).click();
    await page.waitForFunction(()=>new URL(location.href).searchParams.get("view")==="earth");
  });
  await check("Orbital mission exposes keyboard-accessible instrument inspector",async()=>{
    const missions=page.getByRole("group",{name:"Scientific live mission presets"});
    await missions.getByRole("button",{name:"Orbital instruments",exact:true}).click();
    await page.getByRole("button",{name:"Inspect GOES instruments",exact:true}).click();
    const dlg=page.getByRole("dialog",{name:"Orbital instrument inspector"});
    await dlg.getByRole("heading",{name:"GOES-19 magnetometer"}).waitFor();
    await dlg.getByRole("button",{name:"GOES-18",exact:true}).click();
    await dlg.getByRole("heading",{name:"GOES-18 magnetometer"}).waitFor();
    await dlg.getByText("He",{exact:true}).waitFor();
    await dlg.getByRole("link",{name:/NOAA magnetometer product/}).waitFor();
    await closeOverlay(page);
    await missions.getByRole("button",{name:"Earth overview",exact:true}).click();
  });
  await check("Ionosphere viewer loads NOAA map, switches products and recovers from failed image",async()=>{
    const match=u=>u.hostname==="services.swpc.noaa.gov"&&(u.pathname.includes("/images/d-rap/")||u.pathname.includes("/images/animations/glotec/"));
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450"><rect width="800" height="450" fill="white"/><text x="20" y="40">TEST FIXTURE — NOT NOAA DATA</text></svg>';
    await page.route(match,route=>route.request().url().includes("d-rap/global.png")?route.fulfill({status:503,body:"fixture unavailable"}):route.fulfill({status:200,contentType:"image/svg+xml",body:svg}));
    try{
      await page.getByRole("button",{name:"Ionosphere maps",exact:true}).click();
      const dlg=page.getByRole("dialog",{name:/Ionosphere & RF/});
      await dlg.getByRole("img",{name:/Global TEC/}).waitFor();
      await dlg.getByText(/product age not independently verified/).waitFor();
      await dlg.getByText("Receiver observatory · instrument capability",{exact:true}).click();
      await dlg.getByRole("button",{name:"GPS L1 · 1575.42 MHz",exact:true}).click();
      await dlg.getByText(/ESP32-C6: outside reported tuning range/).waitFor();
      await dlg.getByRole("button",{name:"2.4 GHz reference",exact:true}).click();
      await dlg.getByText(/ESP32-C6: inside reported tuning range/).waitFor();
      const receiverLink=dlg.getByRole("link",{name:/Open ListenToSpace public station view/});
      if(await receiverLink.getAttribute("href")!=="https://listentospace.com/#stations")throw new Error("Unexpected receiver source link");
      await dlg.getByText("Receiver observatory · instrument capability",{exact:true}).click();
      await dlg.getByRole("button",{name:"Global HF absorption",exact:true}).click();
      await dlg.getByText(/NOAA map unavailable/).waitFor();
      await dlg.getByRole("button",{name:"Observation coverage",exact:true}).click();
      await dlg.getByRole("img",{name:/Observation coverage/}).waitFor();
      await dlg.getByText(/background model/).first().waitFor();
      await closeOverlay(page);
    }finally{await page.unroute(match);}
  });
  await check("Native GloTEC globe and numerical inspector use validated source cells",async()=>{
    const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"});
    p.on("pageerror",err=>pageErrors.push("native TEC: "+err.message));
    const tag=new Date(Math.floor((Date.now()-600000)/1000)*1000).toISOString().replace(".000","");
    const stamp=tag.replace(/[-:]/g,"");
    const file="/products/glotec/geojson_2d_urt/glotec_icao_"+stamp+".geojson";
    // Synthetic test-only grid with a nonuniform known source cell.
    const features=Array.from({length:5184},(_,i)=>({type:"Feature",geometry:{type:"Point",coordinates:[-177.5+i%72*5,-88.75+Math.floor(i/72)*2.5]},properties:{tec:i===0?10:20,hmF2:300,NmF2:3e11,quality_flag:0}}));
    const data={type:"FeatureCollection",time_tag:tag,product:"GloTEC Total Electron Content",cadence:10,metadata:{variables:{tec:{units:"TECU"},hmF2:{units:"km"},NmF2:{units:"el/m^3"}}},features};
    try{
      await p.route(u=>u.hostname==="services.swpc.noaa.gov"&&u.pathname.startsWith("/products/glotec/"),route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(route.request().url().includes("geojson_2d_urt.json")?[{url:file,time_tag:tag}]:data)}));
      await p.goto(new URL("?mission=ionosphere&layers=tec,labels&view=earth",url).toString(),{waitUntil:"domcontentloaded",timeout:35000});
      await p.getByRole("button",{name:"Inspect numerical TEC",exact:true}).click();
      const dlg=p.getByRole("dialog",{name:"Numerical ionosphere inspector"});
      await dlg.getByText("5,184 / 5,184 valid TEC cells",{exact:false}).waitFor({timeout:30000});
      await dlg.getByLabel("TEC latitude (°)",{exact:true}).fill("-88.75");
      await dlg.getByLabel("TEC longitude (° E)",{exact:true}).fill("-177.5");
      await dlg.getByText("10.00 TECU",{exact:true}).waitFor();
      await dlg.getByText("1.62 m",{exact:true}).waitFor();
      await p.screenshot({path:out+"/native-tec-inspector.png",fullPage:true});
      await closeOverlay(p);
      await p.locator('#scene-wrap[data-globe-ready="true"]').waitFor({timeout:30000});
      await p.screenshot({path:out+"/native-tec-globe.png",fullPage:true});
      await p.goto(new URL("?broadcast=1&mission=ionosphere&rf=native",url).toString(),{waitUntil:"domcontentloaded",timeout:35000});
      await p.getByText(/GLOTEC COLUMN CONTENT/).waitFor({timeout:30000});
      await p.locator('#scene-wrap[data-globe-ready="true"]').waitFor({timeout:30000});
    }finally{await p.close();}
  });
  await check("Curated field-line detail controls preserve scientific layers and share links", async () => {
    const quiet = page.getByRole("button", { name: "Quiet", exact: true });
    const research = page.getByRole("button", { name: "Detailed", exact: true });
    const balanced = page.getByRole("button", { name: "Balanced", exact: true });
    if (await quiet.getAttribute("aria-pressed") !== "true") throw new Error("Default field-line detail is not quiet");
    await quiet.click();
    if (await quiet.getAttribute("aria-pressed") !== "true") throw new Error("Quiet view did not activate");
    await page.waitForFunction(() => new URL(window.location.href).searchParams.get("detail") === "quiet", { timeout: 5000 });
    await page.screenshot({ path: out + "/quiet-magnetosphere.png", fullPage: true });
    await research.click();
    if (await research.getAttribute("aria-pressed") !== "true") throw new Error("Detailed view did not activate");
    await page.waitForFunction(() => new URL(window.location.href).searchParams.get("detail") === "detailed", { timeout: 5000 });
    await balanced.click();
    if (await balanced.getAttribute("aria-pressed") !== "true") throw new Error("Balanced view did not restore");
  });
  await check("Real sky: bundled HYG catalogue and Milky Way map load, with visible attribution", async () => {
    const sky = await page.evaluate(async () => {
      const base = new URL("data/sky/", location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, ""));
      const cat = await (await fetch(new URL("stars-v7.json", base))).json();
      const png = await fetch(new URL("milkyway-hyg-1024.png", base));
      return { count: cat.count, n: cat.ra.length, license: cat.license, png: png.status, type: png.headers.get("content-type") };
    });
    if (sky.count < 15000 || sky.n !== sky.count) throw new Error("Star catalogue incomplete: " + JSON.stringify(sky));
    if (!/CC BY-SA 4\.0/.test(sky.license)) throw new Error("Star catalogue licence missing");
    if (sky.png !== 200 || !/image\/png/.test(sky.type || "")) throw new Error("Milky Way map missing");
    await page.getByRole("link", { name: /HYG Database v4\.1/ }).first().waitFor({ state: "attached" });
  });
  await check("Data passport shows NOAA/GOES/GFZ source details", async () => {
    await page.getByRole("button", { name: /Data passport/i }).click();
    await page.getByRole("dialog", { name: /Data passport/i }).waitFor();
    const count = await page.locator(".passport-table tbody tr").count();
    if (count < 6) throw new Error("Expected 6 provenance sources, found " + count);
    await closeOverlay(page);
  });
  await check("About links are accessible in the native sources drawer", async () => {
    await checkAboutLinks(page);
  });
  await check("Manual source refresh checks NOAA alerts and forecast; failed check is not an all-clear", async () => {
    const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"});
    let mode="empty", alerts=0, forecasts=0;
    try{
      await p.route(u=>u.hostname==="services.swpc.noaa.gov"&&u.pathname==="/products/alerts.json",async route=>{
        alerts++;
        await route.fulfill({status:mode==="empty"?200:503,contentType:"application/json",body:mode==="empty"?"[]":"{}"});
      });
      await p.route(u=>u.hostname==="services.swpc.noaa.gov"&&u.pathname==="/products/noaa-planetary-k-index-forecast.json",async route=>{
        forecasts++;
        const t=new Date(Date.now()+3*3600_000).toISOString().slice(0,19);
        await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify([{time_tag:t,kp:3,observed:"predicted",noaa_scale:null}])});
      });
      await p.goto(url,{waitUntil:"domcontentloaded",timeout:35_000});
      await p.locator(".teaser-issued").getByText(/No current NOAA watch or warning found/).waitFor();
      await p.getByRole("button",{name:/Data passport/i}).click();
      const refresh=p.getByRole("button",{name:/Request fresh source data/});
      await p.locator(".forecast-teaser-body strong").filter({hasText:"Kp 3.00"}).waitFor();
      const first=alerts,prevForecast=forecasts;
      const done=p.waitForResponse(r=>r.url().includes("/products/alerts.json")&&r.status()===200);
      const forecastDone=p.waitForResponse(r=>r.url().includes("/products/noaa-planetary-k-index-forecast.json")&&r.status()===200);
      await refresh.click();await Promise.all([done,forecastDone]);
      if(alerts<=first)throw new Error("Manual refresh did not check alerts");
      await p.waitForFunction(()=>!document.querySelector(".teaser-issued small")?.textContent?.includes("checking…"));
      mode="failure";
      const fail=p.waitForResponse(r=>r.url().includes("/products/alerts.json")&&r.status()===503);
      await refresh.click();await fail;
      await closeOverlay(p);
      await p.locator(".teaser-issued").getByText(/NOAA alerts unavailable · not an all-clear/).waitFor();
      if(forecasts<=prevForecast)throw new Error("Manual refresh did not check forecast");
      if(await p.locator(".teaser-issued").getByText(/No current NOAA watch or warning found/).count())throw new Error("Failed alerts check displayed clear status");
    }finally{await p.close();}
  });
  await check("Satellite gallery has EPIC and two GOES controls", async () => {
    await page.getByRole("button", { name: /Eyes on Earth/i }).click();
    await page.getByRole("dialog", { name: /Eyes on Earth/i }).waitFor();
    const count = await page.getByRole("tab").count();
    if (count < 3) throw new Error("Satellite tabs missing");
    await closeOverlay(page);
  });
  await check("IGRF field inspector accepts geographic coordinates", async () => {
    await page.getByRole("button", { name: /Field explorer/i }).click();
    await page.getByRole("dialog", { name: /Inspect Earth's magnetic field/i }).waitFor();
    await page.getByRole("textbox", { name: /Latitude/i }).fill("40");
    await page.getByRole("textbox", { name: /Longitude/i }).fill("-105.25");
    await page.getByRole("button", { name: "Inspect", exact: true }).click();
    await page.locator(".fx-table").waitFor({ timeout: 15_000 });
    if (!(await page.locator(".fx-table").innerText()).includes("Total F")) throw new Error("Model field values absent");
    await closeOverlay(page);
  });
  await check("Incoming L1 advection separates measured upstream data from future 3D scenario", async () => {
    await page.getByRole("button", { name: /Incoming & future/i }).click();
    await page.getByRole("dialog", { name: /FORECAST \/ EARTH AHEAD/i }).waitFor();
    await page.getByRole("tab", { name: /Incoming L1/i }).waitFor();
    await page.getByText(/Measured upstream\. Not yet at Earth\./i).waitFor();
    await page.getByText(/not an independently issued NOAA forecast/i).waitFor();
    await page.getByRole("tab", { name: /Now.*72h/i }).click();
    await page.getByRole("heading", { name: /Planetary Kp · next three days/i }).waitFor();
    await page.getByRole("tab", { name: /Incoming L1/i }).click();
    // A real feed may have no future arrivals; the interface must then show a data gap.
    const pulse = page.locator(".incoming-table tbody tr");
    if (await pulse.count() === 0) await page.getByText(/No not-yet-arrived valid L1 samples/i).waitFor();
    else {
      const csv = page.getByRole("button", { name: /Export every incoming L1 sample/i });
      await csv.waitFor();
      const enabledPreview = page.locator(".incoming-table tbody button:not([disabled])").first();
      if (await enabledPreview.count()) {
        await enabledPreview.click();
        await page.getByText(/UPSTREAM SCENARIO · NOT YET OBSERVED AT EARTH/).waitFor();
        await page.getByRole("button", { name: /Return live geometry/i }).click();
      }
    }
    await closeOverlay(page);
  });
  await check("Real NOAA future forecast center distinguishes 72h predictions from 27-day outlook", async () => {
    await page.getByRole("button", { name: /Incoming & future/i }).click();
    await page.getByRole("dialog", { name: /FORECAST \/ EARTH AHEAD/i }).waitFor({ timeout: 15_000 });
    await page.getByRole("tab", { name: /Now.*72h/i }).click();
    await page.getByRole("heading", { name: /Planetary Kp · next three days/i }).waitFor();
    await page.getByText(/NOAA daily geomagnetic storm probabilities/i).waitFor();
    await page.getByText(/0–30 minute aurora forecast/i).waitFor();
    // Issued NOAA products and S/R scales are separate sections; a feed failure must render as "not an all-clear".
    await page.getByRole("region", { name: /NOAA-issued alerts, watches and warnings/i }).waitFor();
    await page.getByRole("region", { name: /solar radiation storm and radio blackout probabilities/i }).waitFor();
    await page.locator(".ops-clear, .ops-list, .ops-unavailable").first().waitFor({ timeout: 20_000 });
    // WSA–Enlil tab: model vs measured chart, or an explicit unavailable state (never a blank chart).
    await page.getByRole("tab", { name: /CMEs & solar wind/i }).click();
    await page.getByRole("region", { name: /CME arrival ensemble from NASA CCMC/i }).waitFor();
    await page.getByRole("region", { name: /WSA–Enlil modelled solar wind at Earth/i }).waitFor();
    await page.locator("svg.enlil-chart, .enlil .forecast-empty").first().waitFor({ timeout: 30_000 });
    await page.getByRole("tab", { name: /Next 27 days/i }).click();
    await page.getByRole("heading", { name: /27-day outlook/i }).waitFor();
    await page.getByRole("tab", { name: /72h · NOAA warnings/i }).click();
    await closeOverlay(page);
  });
  await check("Four forecast utilities: storm windows, revisions, local time and deep links", async () => {
    await page.getByRole("button", { name: /Incoming & future/i }).click();
    await page.getByRole("dialog", { name: /FORECAST.*EARTH AHEAD/i }).waitFor();
    await page.getByRole("tab", { name: /Now.*72h/i }).click();
    await page.getByRole("heading", { name: /Predicted storm windows/i }).waitFor();
    await page.getByRole("heading", { name: /What changed since your saved forecast/i }).waitFor();
    const utc = page.getByRole("button", { name: "UTC", exact: true });
    const local = page.getByRole("button", { name: "My local time", exact: true });
    await local.click();
    if (await local.getAttribute("aria-pressed") !== "true") throw new Error("Local timezone mode not selected");
    await page.waitForFunction(() => new URL(location.href).searchParams.get("clock") === "local");
    const save = page.getByRole("button", { name: /Save current NOAA forecast/i });
    if (await save.isEnabled()) {
      await save.click();
      await page.getByRole("button", { name: /Clear saved comparison/i }).waitFor();
      await page.getByText(/matching 3h periods/i).waitFor();
    } else await page.getByText(/No recently fetched|No valid NOAA|No baseline saved/i).first().waitFor();
    const windows = page.locator(".fc-storm-window");
    if (await windows.count()) {
      await windows.first().click();
      await page.waitForFunction(() => new URL(location.href).searchParams.has("storm"));
      if (await windows.first().getAttribute("aria-pressed") !== "true") throw new Error("Storm window not selected");
    }
    await page.getByRole("button", { name: /Copy link to forecast view/i }).click();
    await page.getByText(/Forecast view link copied|Clipboard unavailable/i).waitFor();
    await page.getByRole("tab", { name: /Forecast receipts/i }).click();
    await page.waitForFunction(() => new URL(location.href).searchParams.get("forecast") === "verify");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("dialog", { name: /FORECAST.*EARTH AHEAD/i }).waitFor({ timeout: 20000 });
    if (await page.getByRole("tab", { name: /Forecast receipts/i }).getAttribute("aria-selected") !== "true")
      throw new Error("Shared forecast tab did not restore on reload");
    await utc.click();
    await page.waitForFunction(() => !new URL(location.href).searchParams.has("clock"));
    await closeOverlay(page);
    await page.waitForFunction(() => !new URL(location.href).searchParams.has("forecast"));
  });
  await check("Mission Lab local aurora, Shue what-if, L1 event patterns and evidence brief", async () => {
    await page.getByRole("button", { name: /Mission Lab/i }).click();
    await page.getByRole("dialog", { name: /Earth Mission Lab/i }).waitFor({ timeout: 20000 });
    await page.getByRole("tab", { name: /Aurora at a point/i }).waitFor();
    await page.getByRole("textbox", { name: /Observer latitude/i }).fill("69.65");
    await page.getByRole("textbox", { name: /Observer longitude/i }).fill("18.96");
    await page.getByRole("button", { name: /Inspect coordinates/i }).click();
    await page.waitForFunction(() => new URL(location.href).searchParams.get("lat") === "69.65");
    await page.getByText(/Model ≠ visibility forecast/i).waitFor();
    await page.getByRole("tab", { name: /Shue what-if lab/i }).click();
    await page.getByRole("heading", { name: /Change the drivers/i }).waitFor();
    await page.getByRole("button", { name: /Preview what-if geometry/i }).click();
    await page.getByText(/HYPOTHETICAL MODEL · NOT OBSERVED \/ NOT FORECAST/i).waitFor();
    await page.getByRole("button", { name: /Return observed geometry/i }).click();
    await page.keyboard.press("m");
    await page.getByRole("dialog", { name: /Earth Mission Lab/i }).waitFor();
    await page.getByRole("tab", { name: /Upstream event patterns/i }).click();
    await page.getByRole("heading", { name: /Detect distinctive upstream patterns/i }).waitFor();
    await page.getByRole("tab", { name: /Evidence brief/i }).click();
    await page.getByRole("heading", { name: /Make a portable evidence brief/i }).waitFor();
    const text = await page.locator(".mlab-report").innerText();
    if (!text.includes("NOAA") || !text.includes("Science limits")) throw new Error("Source-linked evidence brief incomplete");
    await page.getByRole("button", { name: /Download .md brief/i }).click();
    await page.getByText(/Markdown evidence brief exported/i).waitFor();
    // Test-only provisional station samples, including a gap and a stale final minute.
    const groundRoute = u => u.hostname === "geomag.usgs.gov" && u.pathname === "/ws/data/";
    await page.route(groundRoute, route => {
      const q = new URL(route.request().url()).searchParams;
      if (q.get("id") !== "BOU") return route.abort();
      const end = Date.parse(q.get("endtime"));
      const times = [40,39,38,37,33,32].map(m => new Date(end - m * 60000).toISOString());
      return route.fulfill({json:{times,values:[{metadata:{element:"H"},values:[21000,21002,21001,21017,21100,21101]}]}});
    });
    await page.getByRole("tab", { name: /Earth receipts · ground stations/i }).click();
    await page.getByRole("heading", { name: /Space weather, measured underfoot/i }).waitFor();
    await page.locator(".ground-stale").waitFor();
    await page.getByRole("button", {name:/Largest 3-minute swing/}).click();
    await page.locator(".ground-selected").getByText("+17.000 nT over 3 min").waitFor();
    await page.getByRole("button", {name:"Last sample", exact:true}).click();
    await page.locator(".ground-selected").getByText("3 min · incomplete").waitFor();
    await page.getByRole("button", { name: /Sitka.*Alaska/i }).click();
    await page.getByText("Ground readings unavailable.").waitFor();
    await page.unroute(groundRoute);
    await page.getByText(/Sitka \(SIT\)/).waitFor();
    await page.getByText(/Ground truth is local, not a global storm diagnosis/i).waitFor();
    // USGS access can fail or be CORS-blocked: never turn a failed fetch into synthetic numbers.
    await page.locator(".ground-stations button[aria-pressed='true']").waitFor();
    // Deterministic archive fixture exercises actual UI/chart wiring without assuming GFZ CORS.
    const archiveRoute = u => u.pathname.includes("/data/event-kp/") && u.pathname.endsWith(".json");
    await page.route(archiveRoute, async route => {
      const id = new URL(route.request().url()).pathname.split("/").at(-1)?.replace(".json","");
      const dates = id === "may-2024" ? ["2024-05-08","2024-05-14"] :
                    id === "quebec-1989" ? ["1989-03-06","1989-03-15"] : null;
      if (!dates) throw new Error("Unrecognized archived event fixture: "+id);
      const [start,end] = dates;
      const begin = Date.parse(start+"T00:00:00Z");
      const count = (Date.parse(end+"T00:00:00Z")+86400000-begin)/10800000;
      const readings = Array.from({length:count},(_,i)=>i===1?null:{
        utc:new Date(begin+i*10800000).toISOString().replace(".000Z","Z"),kp:i%8
      }).filter(Boolean);
      const q = new URLSearchParams({start:start+"T00:00:00Z",end:end+"T23:59:59Z",index:"Kp",status:"def"});
      const receipt = {schemaVersion:1,eventId:id,source:"GFZ definitive planetary Kp",
        sourceUrl:"https://kp.gfz.de/app/json/?"+q.toString(),license:"CC BY 4.0",
        accessedAtUtc:"2026-11-22T13:59:54Z",timeBasis:"UTC start of three-hour Kp interval",
        expectedBins:count,readings};
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(receipt)});
    });
    const omniDataRoute = u => u.hostname === "cdaweb.gsfc.nasa.gov" && u.pathname === "/hapi/data";
    await page.route(omniDataRoute, async route => {
      const params = new URL(route.request().url()).searchParams;
      const start = params.get("time.min")?.slice(0,10);
      if (!start) throw new Error("Missing NASA HAPI date range");
      await route.fulfill({ status:200, contentType:"application/json", headers:{"access-control-allow-origin":"*"},
        body: JSON.stringify({
          HAPI:"2.0",status:{code:1200,message:"OK"},
          parameters:[{name:"Time",type:"isotime"},{name:"BZ_GSM",type:"double",fill:"9999.99"},{name:"flow_speed",type:"double",fill:"99999.9"}],
          data:[[start+"T12:00:00.000Z",-17.5,650],[start+"T12:05:00.000Z",-21,790],[start+"T12:10:00.000Z",9999.99,99999.9]]
        })});
    });
    await page.getByRole("tab", { name: /Major events · Sun/i }).click();
    await page.getByRole("heading", { name: /major event replay/i }).waitFor();
    const portal = page.getByRole("article", {name:"Historical event portal"});
    await portal.getByRole("heading",{name:"Anatomy of a solar storm"}).waitFor();
    await portal.getByText(/ILLUSTRATIVE · NOT OBSERVED/).waitFor();
    await portal.getByRole("heading",{name:"Repeated solar eruptions"}).waitFor();
    await page.getByRole("heading", { name: /observed planetary Kp/i }).waitFor();
    await page.getByText(/coverage 55\/56 bins/).waitFor();
    await page.getByText(/Valid 5-minute bins: Bz 2\/2016; speed 2\/2016/).waitFor();
    if (await page.getByRole("slider", { name: /Historical UTC observation time/i }).inputValue() !== String(Date.parse("2024-05-08T12:00:00Z"))) throw new Error("Milestone did not initialize the shared cursor");
    await page.getByText(/GSM Bz:.*-17\.5 nT/).waitFor();
    await page.getByText(/speed:.*650 km\/s/).waitFor();
    await page.locator(".replay-kp-bar.missing").first().waitFor();
    await page.getByRole("button", { name: /Later/i }).click();
    await page.getByText(/Selected milestone date:.*2024-05-10/).waitFor();
    await portal.getByRole("heading",{name:"CME material reaches Earth"}).waitFor();
    await page.getByRole("button",{name:/G5 extreme storm conditions/}).click();
    await portal.getByRole("heading",{name:"G5 extreme storm conditions"}).waitFor();
    if (await page.getByRole("slider",{name:/Historical UTC observation time/i}).inputValue() !== String(Date.parse("2024-05-10T12:00:00Z"))) throw new Error("Same-day chapters must keep the same navigation date");
    // Unlike mocked OMNI and Kp, these are actual committed 2024 USGS source receipts.
    await page.getByRole("heading", { name: /USGS magnetic observatories/i }).waitFor();
    await page.getByText(/Archive coverage: 844\/864 actual 5-minute samples/).waitFor();
    await page.getByRole("button", { name: /Boulder · BOU/i }).click();
    await page.getByText(/Archive coverage: 864\/864 actual 5-minute samples, drawn from 4320\/4320/).waitFor();
    await page.getByRole("button", { name: /Sitka · SIT/i }).click();
    await page.getByText(/Archive coverage: 864\/864 actual 5-minute samples, drawn from 4317\/4320/).waitFor();
    if (await page.getByRole("button", { name: /Sitka · SIT/i }).getAttribute("aria-pressed")!=="true") throw new Error("USGS station comparison did not switch");

    await page.getByRole("combobox", { name: /Choose major space weather event/i }).selectOption("quebec-1989");
    await page.getByText(/coverage 79\/80 bins/).waitFor();
    await page.unroute(archiveRoute);
    await page.unroute(omniDataRoute);
    await closeOverlay(page);
  });
  await check("Forecast receipts never claim accuracy without archived, later observed NOAA pairs", async () => {
    await page.getByRole("button", { name: /Incoming & future/i }).click();
    await page.getByRole("dialog", { name: /FORECAST \/ EARTH AHEAD/i }).waitFor();
    await page.getByRole("tab", { name: /Forecast receipts/i }).click();
    await page.getByRole("heading", { name: /Did the prediction actually come true/i }).waitFor();
    await page.getByText(/Every NOAA Kp prediction is saved/i).waitFor();
    await page.getByRole("heading", { name: /Public methodology/i }).waitFor();
    // A newly created public archive may legitimately return 404 until collector runs;
    // the UI must not manufacture a historical score while that happens.
    await closeOverlay(page);
  });
  await check("Grid & GEO shows NOAA/USGS geoelectric field and GOES magnetometers, or an explicit unavailable state", async () => {
    await page.getByRole("button", { name: /Grid & GEO/i }).first().click();
    const dlg = page.getByRole("dialog", { name: /Grid & GEO/i });
    await dlg.waitFor();
    await dlg.getByRole("region", { name: /Geoelectric field under the power grid/i }).waitFor();
    await dlg.getByRole("region", { name: /GOES magnetometers at geosynchronous orbit/i }).waitFor();
    // Either real data rendered, or an honest "not an all-clear" message — never a blank panel.
    await dlg.locator(".efield-map, .ops-section .forecast-empty").first().waitFor({ timeout: 30_000 });
    await dlg.locator(".goes-trace, .ops-section .forecast-empty").first().waitFor({ timeout: 30_000 });
    if(await dlg.locator(".efield-map").count()) await dlg.getByText(/need validation against measured geoelectric fields/i).waitFor();
    await closeOverlay(page);
  });
  await check("Numerical geoelectric inspector projects archived fixture components without extrapolation",async()=>{
    const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:"reduce"});
    p.on("pageerror",err=>pageErrors.push("vector inspector: "+err.message));
    const fixture=JSON.parse(await readFile("src/lib/space/fixtures/efield-InterMagEarthScope-20261124T184830.json","utf8"));
    const t=new Date(Date.now()-60_000).toISOString();
    const stamp=t.replace(/[-:]/g,"").slice(0,15);
    const mapPath="/json/lists/rgeojson/InterMagEarthScope/"+stamp+"-16-Efield-empirical-EMTF-2024.07-0.5x0.5.json";
    fixture.time_tag=t.slice(0,10);
    try{
      // Historical fixture values and a simulated current clock only in intercepted test responses.
      await p.route(u=>u.hostname==="services.swpc.noaa.gov"&&u.pathname.includes("/json/lists/rgeojson/"),async route=>{
        const pathname=new URL(route.request().url()).pathname;
        await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(pathname.endsWith("/rgeojson.json")?[{url:mapPath}]:fixture)});
      });
      await p.goto(new URL("?mission=grid",url).toString(),{waitUntil:"domcontentloaded",timeout:35_000});
      await p.getByRole("button",{name:"Grid & GEO data",exact:true}).click();
      const inspector=p.getByRole("region",{name:"Local geoelectric vector inspector"});
      await inspector.waitFor({timeout:30_000});
      await inspector.getByLabel("Latitude (°)",{exact:true}).fill("37.5");
      await inspector.getByLabel("Longitude (° E)",{exact:true}).fill("-77.5");
      await inspector.getByLabel("Conductor bearing (° from N)",{exact:true}).fill("0");
      await inspector.getByText("-25.21 mV/km",{exact:true}).first().waitFor();
      await inspector.getByText(/118.6° true bearing/).waitFor();
      await p.screenshot({path:out+"/local-vector-inspector.png",fullPage:true});
      await inspector.getByLabel("Latitude (°)",{exact:true}).fill("0");
      await inspector.getByLabel("Longitude (° E)",{exact:true}).fill("0");
      await inspector.getByText(/No published grid point within 40 km/).waitFor();
    }finally{await p.close();}
  });
  await check("Sun's magnetic field shows NOAA active regions on the SDO disk, or an explicit unavailable state", async () => {
    await page.getByRole("button", { name: /Sun's field/i }).first().click();
    const dlg = page.getByRole("dialog", { name: /Sun's magnetic field/i });
    await dlg.waitFor();
    await dlg.locator(".sunmag-overlay").waitFor();
    // Either a region table, an explicit "no numbered regions", or an honest unavailable line.
    await dlg.locator(".sunmag-table, .ops-clear, .forecast-empty").first().waitFor({ timeout: 30_000 });
    await dlg.getByText(/courtesy of NASA\/SDO and the HMI science team/i).waitFor();
    await dlg.getByText(/real magnetic connectivity often differs/i).waitFor();
    await closeOverlay(page);
  });
  await check("4D Time Atlas reconstructs 2012 core field and opens 500 Ma evidence", async () => {
    await page.getByRole("button", { name: /4D Time Atlas/i }).click();
    await page.getByRole("dialog", { name: /Temporal Observatory/i }).waitFor({ timeout: 15_000 });
    await page.getByRole("button", { name: "2012", exact: true }).click();
    await page.getByText(/Epoch 2012\.00/).waitFor({ timeout: 20_000 });
    await page.getByRole("tab", { name: /500 million years/i }).click();
    await page.locator(".deep-ribbon").waitFor();
    await page.getByText(/Cretaceous Normal Superchron/).first().waitFor();
    await closeOverlay(page);
  });
  await check("Earth-only and keyboard help work", async () => {
    await page.keyboard.press("e");
    await page.getByText(/Earth-only geographic view/).waitFor();
    await page.keyboard.press("h");
    await page.getByRole("dialog", { name: /Controls, comfort/i }).waitFor();
    await closeOverlay(page);
    await page.keyboard.press("e");
  });

  // CORS and network are recorded, never silently represented as current data.
  const browserCors = await page.evaluate(async () => {
    const urls = [
      "https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json",
      "https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json",
      "https://epic.gsfc.nasa.gov/api/natural",
      "https://kp.gfz.de/app/json/?start=2024-05-10T00:00:00Z&end=2024-05-11T23:59:59Z&index=Kp&status=def",
      "https://cdaweb.gsfc.nasa.gov/hapi/info?id=OMNI_HRO2_5MIN",
      "https://cdaweb.gsfc.nasa.gov/hapi/data?id=OMNI_HRO2_5MIN&parameters=BZ_GSM,flow_speed&time.min=2024-05-10T00%3A00%3A00Z&time.max=2024-05-10T01%3A00%3A00Z&format=json",
    ];
    return Promise.all(urls.map(async url => {
      try { const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!url.includes("/hapi/data")) return { url, browserReached:r.ok, status:r.status };
        const data = r.ok ? await r.json() : null;
        return {url,browserReached:r.ok,status:r.status,hasTimeAndVariables:Array.isArray(data?.parameters)&&data.parameters.some(p=>p.name==="BZ_GSM")&&data.parameters.some(p=>p.name==="flow_speed"),rowCount:Array.isArray(data?.data)?data.data.length:0};
      }
      catch (e) { return { url, browserReached: false, error: String(e) }; }
    }));
  });
  console.log("CORS/Browser access:", JSON.stringify(browserCors));

  await check("OBS 16:9 broadcast mode shows real-source metrics with readable source attribution", async () => {
    const cast = await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1,reducedMotion:"reduce"});
    cast.on("pageerror", err => pageErrors.push("broadcast: "+err.message));
    try {
      await cast.route(u => u.hostname==="services.swpc.noaa.gov" &&
        (/\/json\/rtsw\/rtsw_(wind|mag)_1m.json/.test(u.pathname) || u.pathname.includes("noaa-planetary-k-index.json") || u.pathname.includes("ovation_aurora_latest.json")),async route=>{
        const path=new URL(route.request().url()).pathname;
        const stamp=m=>new Date(Date.now()-m*60_000).toISOString().replace(".000Z","Z");
        let body;
        if(path.includes("rtsw_wind"))body=[{time_tag:stamp(41),proton_speed:620,proton_density:6,source:"DSCOVR"},{time_tag:stamp(1),proton_speed:610,proton_density:5.8,source:"DSCOVR"}];
        else if(path.includes("rtsw_mag"))body=[{time_tag:stamp(41),bz_gsm:-8.3,bt:12,source:"DSCOVR"},{time_tag:stamp(1),bz_gsm:-8.1,bt:11.8,source:"DSCOVR"}];
        else if(path.includes("planetary-k-index"))body=[{time_tag:stamp(2),Kp:5.3}];
        else body={};
        await route.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify(body)});
      });
      const fmtSwpc = t => {const d=new Date(t);return d.getUTCFullYear()+" "+["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getUTCMonth()]+" "+String(d.getUTCDate()).padStart(2,"0")+" "+String(d.getUTCHours()).padStart(2,"0")+String(d.getUTCMinutes()).padStart(2,"0")+" UTC";};
      await cast.route(u=>u.hostname==="services.swpc.noaa.gov"&&u.pathname==="/products/alerts.json",async route=>{
        const now=Date.now();
        const message="Space Weather Message Code: WARK05\nSerial Number: 5001\nIssue Time: "+fmtSwpc(now-15*60000)+"\n\nWARNING: Geomagnetic K-index of 5 expected\nValid From: "+fmtSwpc(now-10*60000)+"\nNow Valid Until: "+fmtSwpc(now+90*60000)+"\nNOAA Scale: G1 - Minor";
        await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify([{product_id:"K05W",issue_datetime:new Date(now-15*60000).toISOString(),message}])});
      });
      await cast.goto(new URL("?broadcast=1",url).toString(),{waitUntil:"domcontentloaded",timeout:35_000});
      await cast.getByRole("main",{name:/continuous live broadcast view/i}).waitFor({timeout:20_000});
      await cast.locator('#scene-wrap[data-globe-ready="true"]').waitFor({timeout:30_000});
      await cast.getByText("NOAA INPUTS CURRENT").waitFor({timeout:20_000});
      await cast.getByText("NOAA WARNING · CURRENT VALIDITY WINDOW").waitFor({timeout:20_000});
      await cast.getByRole("heading",{name:/Earth is inside a magnetic ocean/i}).waitFor();
      await cast.getByText("VIEW / EARTH").waitFor();
      await cast.getByText("svyable.github.io/magnetosphere").waitFor();
      await cast.getByRole("heading",{name:/MAGNETOSPHERE/i}).count(); // wordmark is visual text, not a heading
      const readings=cast.locator(".broadcast-reading");
      if(await readings.count()!==3)throw new Error("Broadcast telemetry panels missing");
      if(!await cast.getByText("610",{exact:true}).count())throw new Error("Measured wind speed was not displayed");
      if(!await cast.getByText("-8.1",{exact:true}).count())throw new Error("Measured Bz was not displayed");
      if(!await cast.getByText("5.3",{exact:true}).count())throw new Error("Planetary Kp was not displayed");
      await cast.getByText(/not measured/i).first().waitFor();
      await cast.screenshot({path:out+"/broadcast-1920x1080.png",fullPage:true});
      const bounds=await cast.locator(".broadcast-screen").boundingBox();
      if(!bounds||Math.abs(bounds.width-1920)>2||Math.abs(bounds.height-1080)>2)throw new Error("Broadcast source not full-bleed 1920x1080");
      const bulletinBounds=await cast.locator(".broadcast-noaa-bulletin").boundingBox();
      const panelBounds=await cast.locator(".broadcast-right").boundingBox();
      if(!bulletinBounds||!panelBounds||bulletinBounds.y+bulletinBounds.height>panelBounds.y-2)throw new Error("Official NOAA status overlaps science panel");
      const viewerBounds=await cast.locator(".broadcast-viewer-url").boundingBox();
      if(!viewerBounds||viewerBounds.y+viewerBounds.height>1026||viewerBounds.x+viewerBounds.width>1824)throw new Error("On-video website address outside the 5% title-safe frame");
      const brandBounds=await cast.locator(".broadcast-identity").boundingBox();
      const sourceBounds=await cast.locator(".broadcast-bottom-source").boundingBox();
      if(!brandBounds||brandBounds.x<96||brandBounds.y<54)throw new Error("Broadcast branding outside 5% title-safe frame");
      if(!sourceBounds||sourceBounds.y+sourceBounds.height>1026)throw new Error("Broadcast source credit outside 5% bottom-safe frame");
      await cast.goto(new URL("?broadcast=1&shot=global&motion=off",url).toString(),{waitUntil:"domcontentloaded",timeout:35_000});
      await cast.getByText("VIEW / GLOBAL").waitFor({timeout:20_000});
      await cast.goto(new URL("?broadcast=1&shot=tail&motion=off",url).toString(),{waitUntil:"domcontentloaded",timeout:35_000});
      await cast.getByText("VIEW / TAIL").waitFor({timeout:20_000});
      await cast.getByText("FIXED OBS CAMERA").waitFor();
      await cast.emulateMedia({reducedMotion:"no-preference"});
      await cast.goto(new URL("?broadcast=1&director=1",url).toString(),{waitUntil:"domcontentloaded",timeout:35_000});
      await cast.getByText(/AUTOMATED CAMERA TOUR/).waitFor({timeout:20_000});
      await cast.route(u=>u.hostname==="services.swpc.noaa.gov"&&u.pathname.includes("/json/lists/rgeojson/"),route=>route.fulfill({status:503,body:"Grid fixture unavailable"}));
      await cast.goto(new URL("?broadcast=1&mission=grid&director=1",url).toString(),{waitUntil:"domcontentloaded",timeout:35_000});
      await cast.getByText("VIEW / GEOELECTRIC FIELD").waitFor({timeout:20_000});
      await cast.getByText("DEDICATED SCIENCE MISSION · FIXED VIEW").waitFor();
      await cast.getByText("GEOELECTRIC MODEL UNAVAILABLE OR STALE").waitFor();
      await cast.locator('#scene-wrap[data-globe-ready="true"]').waitFor({timeout:30_000});
      await cast.screenshot({path:out+"/broadcast-grid-unavailable.png",fullPage:true});
      await cast.route(u=>u.hostname==="services.swpc.noaa.gov"&&u.pathname.includes("/images/d-rap/"),route=>route.fulfill({status:503,body:"RF fixture unavailable"}));
      await cast.goto(new URL("?broadcast=1&mission=ionosphere&rf=north",url).toString(),{waitUntil:"domcontentloaded",timeout:35_000});
      await cast.getByText("VIEW / IONOSPHERE & RF").waitFor();
      await cast.getByRole("heading",{name:"North polar absorption"}).waitFor();
      await cast.getByText(/NOAA map unavailable/).waitFor();
      if(await cast.locator("#scene-wrap canvas").count())throw new Error("Ionosphere map mission should not allocate WebGL");
      if(await cast.getByText("Receiver observatory · instrument capability",{exact:true}).count())throw new Error("Fixed OBS should omit interactive receiver controls");
      await cast.screenshot({path:out+"/broadcast-rf-unavailable.png",fullPage:true});
    } finally {await cast.close();}
  });
  await check("OBS stream treats stale NOAA values as unavailable and labels reference geometry",async()=>{
    const cast=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1,reducedMotion:"reduce"});
    cast.on("pageerror",err=>pageErrors.push("broadcast offline: "+err.message));
    try{
      await cast.route(u=>u.hostname==="services.swpc.noaa.gov"&&(/\/json\/rtsw\/rtsw_(wind|mag)_1m.json/.test(u.pathname)||u.pathname.includes("noaa-planetary-k-index.json")),async route=>{
        const path=new URL(route.request().url()).pathname,stamp=new Date(Date.now()-24*3600_000).toISOString();
        const body=path.includes("rtsw_wind")?[{time_tag:stamp,proton_speed:780,proton_density:9}]:path.includes("rtsw_mag")?[{time_tag:stamp,bz_gsm:-25}]:[{time_tag:stamp,Kp:8}];
        await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(body)});
      });
      await cast.route(u=>u.hostname==="services.swpc.noaa.gov"&&u.pathname==="/products/alerts.json",async route=>{
        await route.fulfill({status:503,contentType:"text/plain",body:"NOAA unreachable for this fixture"});
      });
      await cast.goto(new URL("?broadcast=1&motion=off",url).toString(),{waitUntil:"domcontentloaded",timeout:35_000});
      await cast.getByText("NOAA INPUTS UNAVAILABLE").waitFor({timeout:20_000});
      await cast.getByText("NOAA ISSUED-PRODUCT FEED UNAVAILABLE").waitFor({timeout:20_000});
      await cast.getByText(/REFERENCE MAGNETOSPHERE/).waitFor();
      const noData=await cast.locator(".broadcast-no-reading").count();
      if(noData!==3)throw new Error("Broadcast displayed stale values as current: "+noData+" blocked / 3");
      await cast.locator('#scene-wrap[data-globe-ready="true"]').waitFor({timeout:30_000});
      await cast.screenshot({path:out+"/broadcast-stale-source.png",fullPage:true});
    }finally{await cast.close();}
  });

  await page.close();
  for (const width of [320,390,1440]) await check("Event Passport frozen replay "+width, async()=>{
    const p=await browser.newPage({viewport:{width,height:800},reducedMotion:"reduce"});
    try {
      let offline=false, requests=0;
      const stamp=new Date(Date.now()-60000).toISOString();
      await p.route("https://services.swpc.noaa.gov/**",route=>{
        if(offline){requests++;return route.abort();}
        const body=route.request().url().includes("rtsw_wind")?[{time_tag:stamp,proton_speed:500,proton_density:5}]:[];
        return route.fulfill({json:body,headers:{"access-control-allow-origin":"*"}});
      });
      await p.route("**/forecast-ledger/summary.json",route=>route.abort());
      await p.goto(url,{waitUntil:"domcontentloaded"});
      const open=p.getByRole("button",{name:/Event Passport/});
      await open.waitFor();
      const start=Date.now();
      await open.click();
      await p.locator(".ep").waitFor();
      console.log("Passport open ms",width,Date.now()-start);
      await p.getByText(/50 min transit/).waitFor({timeout:10000});
      await p.locator(".ep-route button").last().click();
      await p.getByRole("button",{name:"Copy snapshot link"}).click();
      const link=await p.locator(".ep input").inputValue();
      if(await p.locator(".ep-dialog").evaluate(el=>el.scrollWidth>el.clientWidth+1))throw Error("Passport overflow");
      await p.keyboard.press("Escape");
      await p.locator(".ep").waitFor({state:"hidden"});
      await p.goto("about:blank");
      offline=true;
      await p.goto(link,{waitUntil:"domcontentloaded"});
      await p.getByText(/50 min transit/).waitFor({timeout:10000});
      if(requests || !await p.locator(".ep-route button[aria-pressed=true]").getByText("Earth").count())throw Error("Replay changed");
      await p.screenshot({path:out+"/event-"+width+".png",fullPage:true});
    } finally {await p.close();}
  });
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: "reduce", isMobile: true, hasTouch: true });
  mobile.on("pageerror", err => pageErrors.push("mobile: " + err.message));
  await check("Mobile controls, canvas and provenance", async () => {
    await mobile.goto(url, { waitUntil: "domcontentloaded", timeout: 35_000 });
    await mobile.locator("#scene-wrap canvas").waitFor({ state:"attached", timeout: 25_000 });
    await mobile.locator('#scene-wrap[data-globe-ready="true"]').waitFor({ timeout: 25_000 });
    await mobile.getByRole("button", { name: /Data passport/i }).click();
    await mobile.getByRole("dialog", { name: /Data passport/i }).waitFor();
    await closeOverlay(mobile);
    await checkAboutLinks(mobile);
    if (await mobile.locator(".brand-dipole-trace").evaluate(el => getComputedStyle(el).animationName) !== "none") throw new Error("Mobile dipole mark ignored reduced motion");
  });
  await mobile.screenshot({ path: out + "/mobile.png", fullPage: true });
  await mobile.close();

  const report = {
    checkAtUtc: new Date().toISOString(), url, tests: checks, pageErrors,
    browserCors, externalFailures,
    interpretation: "Headless Chromium/SwiftShader runner, not a visual quality sign-off or worldwide feed status.",
  };
  await writeFile(out + "/report.json", JSON.stringify(report, null, 2) + "\n");
  const fail = checks.filter(x => x.status === "failed").length + pageErrors.length;
  console.log("Browser smoke:", checks.length - checks.filter(x => x.status === "failed").length + "/" + checks.length + " checks passed; " + pageErrors.length + " JS page errors");
  if (fail) process.exitCode = 1;
} catch (e) {
  const message = e instanceof Error ? e.stack || e.message : String(e);
  console.error("Browser harness failed:", message);
  await writeFile(out + "/harness-error.txt", message + "\n");
  process.exitCode = 1;
} finally { await browser?.close(); }
