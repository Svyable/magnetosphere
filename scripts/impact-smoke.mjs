import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const out = "artifacts/browser-smoke";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-webgl",
    "--enable-unsafe-swiftshader",
    "--no-sandbox",
  ],
});
async function checkAtmosphere(p,width,url){
 const panel=p.getByRole("region",{name:"GEOS Earth atmosphere model"});
 const layer=panel.getByRole("combobox",{name:"Atmosphere model layer"});
 assert.equal(await layer.inputValue(),"off");
 await p.locator('#scene-wrap[data-geos-active="false"]').waitFor();
 await layer.selectOption("salt");
 await panel.getByText(/2027-01-01 18:00 → 2027-01-01 21:00 UTC/).waitFor();
 await p.locator('#scene-wrap[data-geos-active="true"]').waitFor();
 assert(await panel.getByText(/NASA GEOS-FP assimilation model, not a measurement or live forecast/).isVisible());
 const slider=panel.getByRole("slider",{name:"Atmosphere model frame"});
 await slider.press("Home");assert.equal(await slider.inputValue(),"0");
 await panel.getByText(/2027-01-01 12:00 → 2027-01-01 15:00 UTC/).waitFor();
 assert(await p.waitForFunction(()=>new URLSearchParams(location.search).get("geosFrame")==="0"));
 const route="**/data/geos/v1/dust.json";
 await p.route(route,r=>r.abort(),{times:1});
 await layer.selectOption("dust");
 await panel.getByText(/GEOS archive unavailable or failed validation/).waitFor();
 await p.locator('#scene-wrap[data-geos-active="false"]').waitFor();
 await panel.getByRole("button",{name:"Retry GEOS archive"}).click();
 await p.locator('#scene-wrap[data-geos-active="true"]').waitFor();
 await panel.getByText(/2027-01-01 18:00 → 2027-01-01 21:00 UTC/).waitFor();
 await p.screenshot({path:out+"/geos-earth-"+width+".png"});
 await p.getByRole("navigation",{name:"Observatory view"}).getByRole("button",{name:"Sun–Earth",exact:true}).click();
 const journey=p.getByRole("dialog",{name:"Sun Earth observatory"});
 await journey.getByText("Archived GEOS model · Greenwich view").waitFor();
 await journey.locator('.journey-earth svg image[aria-label="GEOS modeled Earth atmospheric layer, geographic Greenwich view"]').waitFor({state:"visible"});
 assert.equal(await journey.locator(".journey-sun svg image").count(),0);
 const jp=journey.getByRole("region",{name:"GEOS Earth atmosphere model"});
 assert.equal(await jp.getByRole("combobox",{name:"Atmosphere model layer"}).inputValue(),"dust");
 await jp.getByRole("slider",{name:"Atmosphere model frame"}).press("Home");
 await journey.getByRole("button",{name:"Share",exact:true}).click();
 const link=await journey.getByRole("textbox",{name:"Journey share link"}).inputValue();
 const q=new URL(link).searchParams;assert.equal(q.get("geos"),"dust");assert.equal(q.get("geosArchive"),"v1");assert.equal(q.get("geosFrame"),"0");
 assert(await journey.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"GEOS overflow "+width);
 await p.screenshot({path:out+"/geos-journey-"+width+".png"});
 await p.goto(link,{waitUntil:"domcontentloaded"});
 const jd=p.getByRole("region",{name:"GEOS Earth atmosphere model"});await jd.getByText(/2027-01-01 12:00 → 2027-01-01 15:00 UTC/).waitFor();
 await p.getByRole("navigation",{name:"Observatory view"}).getByRole("button",{name:"Sun",exact:true}).click();
 assert.equal(await p.getByRole("region",{name:"GEOS Earth atmosphere model"}).count(),0);
 await p.goto(url,{waitUntil:"domcontentloaded"});
 await p.locator('#scene-wrap[data-geos-active="false"]').waitFor();
}
async function checkJourney(p,width,url,motion=false){
  const modes=p.getByRole("navigation",{name:"Observatory view"});
  assert.equal(await modes.getByRole("button",{name:"Earth",exact:true}).getAttribute("aria-pressed"),"true");
  await modes.getByRole("button",{name:"Sun–Earth",exact:true}).click();
  const d=p.getByRole("dialog",{name:"Sun Earth observatory"});
  await d.waitFor();
  await d.getByRole("heading",{name:"Sun → Earth",exact:true}).waitFor();
  await d.getByText("Waiting for evidence",{exact:true}).waitFor();
  const layout=async()=>{
    const box=await d.evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));
    assert(box.scroll<=box.client+1, "Journey layout overflow "+width+" "+JSON.stringify(box));
    assert(await d.locator(".journey-sun svg").isVisible());
  };
  await layout();
  assert(await d.locator(".journey-earth svg").isVisible());
  await d.getByRole("combobox",{name:"Journey event"}).selectOption("may-2024");
  await d.getByText(/Curated historical milestone/).waitFor();
  const slider=d.getByRole("slider",{name:"Journey checkpoint"});
  await slider.press("End");
  assert.equal(await slider.inputValue(),await slider.getAttribute("max"));
  await slider.press("Home");
  assert.equal(await slider.inputValue(),"0");
  if(motion){
    await d.getByRole("button",{name:"Play journey"}).click();
    await p.waitForFunction(()=>Number(document.querySelector(".journey-transport input").value)>0);
    await d.getByRole("button",{name:"Pause journey"}).click();
  }else assert(await d.getByRole("button",{name:"Play journey"}).isDisabled());
  await d.getByRole("button",{name:"Next checkpoint"}).click();
  const stage=await slider.inputValue();
  await d.getByRole("navigation",{name:"Observatory view"}).getByRole("button",{name:"Sun",exact:true}).click();
  await d.getByRole("heading",{name:"The Sun",exact:true}).waitFor();
  assert.equal(await d.locator(".journey-earth svg").count(),0);
  assert.equal(await slider.inputValue(),stage);
  await layout();
  await d.getByRole("button",{name:"Share",exact:true}).click();
  const link=await d.getByRole("textbox",{name:"Journey share link"}).inputValue();
  const q=new URL(link).searchParams;
  assert.equal(q.get("journeyEvent"),"may-2024");assert.equal(q.get("journeyStage"),stage);assert.equal(q.get("view"),"sun");
  await p.screenshot({path:out+"/journey-sun-"+width+".png"});
  await p.goto(link,{waitUntil:"domcontentloaded"});
  await d.getByRole("heading",{name:"The Sun",exact:true}).waitFor();
  assert.equal(await slider.inputValue(),stage);
  await d.getByRole("navigation",{name:"Observatory view"}).getByRole("button",{name:"Sun–Earth",exact:true}).click();
  await layout();assert(await d.locator(".journey-earth svg").isVisible());
  await d.locator("summary").click();
  await d.getByText("No event-specific energetic proton arrival series in this view.").waitFor();
  await layout();
  await p.screenshot({path:out+"/journey-"+width+".png"});
  await p.keyboard.press("Escape");await d.waitFor({state:"hidden"});
  await p.locator("#scene-wrap[data-globe-ready=true] canvas").waitFor({timeout:60000});
  await p.goto(url,{waitUntil:"domcontentloaded"});
}
async function checkSolarSystem(p,width,url){
  await p.getByRole("navigation",{name:"Observatory view"}).getByRole("button",{name:"Solar System",exact:true}).click();
  const d=p.getByRole("dialog",{name:"Solar System atlas"});
  await d.getByRole("heading",{name:"Solar System",exact:true}).waitFor();
  await d.getByRole("heading",{name:"Jupiter",exact:true}).waitFor();
  await d.getByText(/PIA25035 · published 2021-12-17/).waitFor();
  const initialEpoch=await d.getByLabel("Planetary epoch",{exact:true}).inputValue();
  await d.getByRole("button",{name:"Open Juno measured flyby recorder"}).click();
  const recorder=d.getByRole("region",{name:"Juno measured flyby replay"});
  await recorder.getByText("UTC SAMPLE 256/658",{exact:true}).waitFor();
  await recorder.getByText("2022-11-06 21:38:23.996 UTC",{exact:true}).waitFor();
  await recorder.getByText(/Gap 157.001 s/).waitFor();
  await recorder.getByRole("button",{name:"Largest |B| sample",exact:true}).click();
  await recorder.getByText("2022-11-06 21:34:23.995 UTC",{exact:true}).waitFor();
  const sample=recorder.getByRole("slider",{name:"Flyby sample",exact:true});
  await sample.press("Home");await recorder.getByText("UTC SAMPLE 1/658",{exact:true}).waitFor();
  await sample.press("End");await recorder.getByText("UTC SAMPLE 658/658",{exact:true}).waitFor();
  await recorder.getByRole("button",{name:"Ganymede · PJ34",exact:true}).click();
  await recorder.getByText("UTC SAMPLE 61/119",{exact:true}).waitFor();
  await recorder.getByText("2021-06-07 16:56:38.005 UTC",{exact:true}).waitFor();
  await recorder.getByRole("button",{name:"Equatorial XY",exact:true}).click();
  await recorder.getByRole("img",{name:/Ganymede body-fixed XY/}).waitFor();
  assert.equal(await d.getByLabel("Planetary epoch",{exact:true}).inputValue(),initialEpoch);
  await recorder.getByRole("button",{name:"Share sample",exact:true}).click();
  const flybyLink=await recorder.getByRole("textbox",{name:"Flyby share link",exact:true}).inputValue();
  const fq=new URL(flybyLink).searchParams;assert.equal(fq.get("flyby"),"ganymede");assert.equal(fq.get("flybySample"),"60");assert.equal(fq.get("planetDate"),initialEpoch);
  assert(await d.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"Flyby overflow "+width);
  await p.screenshot({path:out+"/flyby-"+width+".png"});
  await p.goto(flybyLink,{waitUntil:"domcontentloaded"});
  await recorder.getByText("UTC SAMPLE 61/119",{exact:true}).waitFor();
  await d.getByRole("button",{name:"Close Juno measured flyby recorder"}).click();
  await recorder.waitFor({state:"hidden"});
  const nav=d.getByRole("navigation",{name:"Select planet"});
  assert.equal(await nav.getByRole("button").count(),8);
  await nav.getByRole("button",{name:"Mars",exact:true}).click();
  await d.getByRole("heading",{name:"Mars",exact:true}).waitFor();
  await d.getByText(/PIA02819 · published 2001-01-17/).waitFor();
  await d.getByText(/No global dynamo field today/).waitFor();
  await d.getByRole("button",{name:"Load original NASA science map"}).click();
  // Offline route fixture blocks remote images; a real unavailable-source state must be visible.
  await d.getByText(/Source image unavailable/).waitFor();
  await d.getByLabel("Planetary epoch",{exact:true}).fill("2024-05-10");
  await d.getByRole("button",{name:"Share atlas"}).click();
  const link=await d.getByRole("textbox",{name:"Atlas share link"}).inputValue();
  assert.equal(new URL(link).searchParams.get("view"),"solar-system");
  assert.equal(new URL(link).searchParams.get("planet"),"mars");
  assert.equal(new URL(link).searchParams.get("planetDate"),"2024-05-10");
  assert(await d.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"Solar System overflow "+width);
  await p.screenshot({path:out+"/solar-system-"+width+".png"});
  await p.goto(link,{waitUntil:"domcontentloaded"});
  await d.getByRole("heading",{name:"Mars",exact:true}).waitFor();
  assert.equal(await d.getByLabel("Planetary epoch",{exact:true}).inputValue(),"2024-05-10");
  await d.getByRole("navigation",{name:"Observatory view"}).getByRole("button",{name:"Sun",exact:true}).click();
  await p.getByRole("dialog",{name:"Sun Earth observatory"}).getByRole("heading",{name:"The Sun",exact:true}).waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("dialog",{name:"Sun Earth observatory"}).waitFor({state:"hidden"});
  await p.locator("#scene-wrap[data-globe-ready=true] canvas").waitFor({timeout:60000});
  await p.goto(url,{waitUntil:"domcontentloaded"});
}
try {
  for (const width of [320, 390, 1440]) {
    const p = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: "reduce" });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const url = process.env.BROWSER_BASE_URL || "http://127.0.0.1:4173/";
    let frozen = false,
      requests = 0,
      drapAttempts = 0;
    await p.route("**/*", (route) => {
      const u = route.request().url();
      if (u.startsWith(url)) return route.continue();
      if (!frozen && u.startsWith("https://services.swpc.noaa.gov/images/d-rap/global.png")) {
        drapAttempts++;
        if (drapAttempts === 1) return route.abort();
        return route.fulfill({
          contentType: "image/svg+xml",
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1"/></svg>',
        });
      }
      if (frozen && !u.startsWith("https://fonts.googleapis.com/")) requests++;
      return route.abort();
    });
    await p.goto(url, { waitUntil: "domcontentloaded" });
    await checkAtmosphere(p,width,url);
    await checkJourney(p,width,url);
    await checkSolarSystem(p,width,url);
    const click = (name) => p.getByRole("button", { name }).first().click();
    await click(/Event Passport/);
    await click(/Earth impact/);
    await p.locator(".effects").waitFor();
    const check = async () =>
      assert(await p.locator(".ep-dialog").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await check();
    await p.getByText("NOAA map unavailable · not an all-clear").waitFor();
    await p.screenshot({ path: out + "/impact-" + width + ".png" });
    await click(/Retry \/ refresh D-RAP map/);
    await p.getByAltText(/Global HF absorption · NOAA SWPC model map/).waitFor();
    assert(drapAttempts >= 2);
    await p.getByText(/Image received .*product age not independently verified/).waitFor();
    await p.locator("#scene-wrap[data-scene-ready=true] canvas").waitFor({ timeout: 60000 });
    const perf = await p.evaluate(async () => {
      const canvas = [...document.querySelectorAll("#scene-wrap canvas")].find((c) =>
        c.getContext("webgl2"),
      );
      if (!canvas) throw Error("No WebGL2 canvas");
      const start = performance.now();
      for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame);
      return {
        msPerAnimationFrame: (performance.now() - start) / 12,
        buffer: [canvas.width, canvas.height],
      };
    });
    console.log(width, perf);
    await click(/Forecast Olympics/);
    await p.getByText(/Third SSC/).waitFor();
    await p.locator(".study select").selectOption({ index: 2 });
    await p.getByText(/Kakioka H/).waitFor();
    await click(/2023 holdout/);
    await p.getByText(/2 matched responses/).waitFor();
    await p.getByText(/12.237 nT/).waitFor();
    await check();
    await p.screenshot({ path: out + "/arrivals-" + width + ".png" });
    const archive = "**/data/arrivals/wind-2005-22-v2.json";
    if (width === 320) await p.route(archive, (route) => route.abort(), { times: 1 });
    await click(/2005–22 replication/);
    if (width === 320) {
      await p.getByText(/No scores shown/).waitFor();
      assert.equal(await p.locator(".study .paired").count(), 0);
      await click(/Retry archive/);
    }
    await p.getByText(/matched responses · 221 windows/).waitFor();
    await p.locator(".study summary").click();
    await check();
    await p.screenshot({ path: out + "/replication-" + width + ".png" });
    const filter = p.locator(".study select").first();
    await filter.selectOption("Abstained");
    assert.equal(await p.locator(".samples").count(), 0);
    await filter.selectOption("Match");
    const slider = p.locator(".samples input");
    const initial = await slider.inputValue();
    await slider.press("Home");
    assert.equal(await slider.inputValue(), "11");
    await click(/First joint crossing/);
    assert.equal(await slider.inputValue(), initial);
    assert.equal(await p.locator(".samples svg").count(), 3);
    await check();
    await p.locator(".samples").scrollIntoViewIfNeeded();
    await p.screenshot({ path: out + "/stations-" + width + ".png" });
    await click(/Storm lab/);
    await p.getByText(/Río Grande all-sky/).waitFor();
    await p.getByText(/36\/36 five-minute/).waitFor();
    await p.locator(".bars").first().waitFor();
    await check();
    await p.screenshot({ path: out + "/lab-" + width + ".png" });
    for (const name of [/St Patrick/, /February/, /Québec/, /Bastille/, /Halloween/, /May 2024/]) {
      await click(name);
      await p.locator(".bars").first().waitFor();
      assert.equal(await p.locator(".bars button").count(), 16);
    }
    await p.locator(".lab select").selectOption("20240510");
    await p.locator(".bars button").nth(5).click();
    await p.getByText(/Kakioka commencement/).waitFor();
    await click(/Share event card/);
    const link = await p.locator(".lab input[readonly]").inputValue();
    await p.keyboard.press("Escape");
    await p.locator(".ep-dialog").waitFor({ state: "hidden" });
    await p.locator("#scene-wrap[data-globe-ready=true] canvas").waitFor();
    await p.goto("about:blank");
    frozen = true;
    await p.goto(link);
    await p.locator(".bars").first().waitFor();
    assert.equal(await p.locator(".bars button[aria-pressed=true]").count(), 2);
    assert.equal(await p.locator(".lab select").inputValue(), "20240510");
    assert.equal(requests, 0);
    assert.deepEqual(errors, []);
    await p.close();
  }
  // Exact 1280 px check with motion enabled, without repeating the full existing suite.
  const p=await browser.newPage({viewport:{width:1280,height:850},reducedMotion:"no-preference"});
  const url=process.env.BROWSER_BASE_URL||"http://127.0.0.1:4173/";
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.route("**/*",route=>route.request().url().startsWith(url)?route.continue():route.abort());
  await p.goto(url,{waitUntil:"domcontentloaded"});
  // On a runner with <=4 logical CPUs the real app defaults to low-power even
  // at desktop widths. Exercise the user-visible policy before enabling motion.
  async function lowPower(enabled){
    await p.getByRole("button",{name:"Keyboard shortcuts",exact:true}).click();
    const help=p.getByRole("dialog",{name:"Controls, comfort & accessibility"});
    const power=help.getByRole("switch",{name:/Low-power mode/});
    await power.waitFor();
    if((await power.getAttribute("aria-checked")==="true")!==enabled)await power.click();
    await p.waitForFunction(expected=>JSON.parse(localStorage.getItem("magnetosphere.prefs.v1")||"{}").lowPower===expected,enabled);
    assert.equal(await power.getAttribute("aria-checked"),String(enabled));
    await help.getByRole("button",{name:"Close · Esc",exact:true}).click();
    await help.waitFor({state:"hidden"});
  }
  await lowPower(true);
  await p.getByRole("navigation",{name:"Observatory view"}).getByRole("button",{name:"Sun–Earth",exact:true}).click();
  const journey=p.getByRole("dialog",{name:"Sun Earth observatory"});
  await journey.getByRole("combobox",{name:"Journey event"}).selectOption("may-2024");
  await journey.getByText(/Curated historical milestone/).waitFor();
  assert(await journey.getByRole("button",{name:"Play journey"}).isDisabled());
  await journey.getByText("Reduced motion or low-power mode: manual checkpoints only.").waitFor();
  await p.keyboard.press("Escape");await journey.waitFor({state:"hidden"});
  await lowPower(false);
  // Start fresh with the explicitly selected preference. OS no-preference still
  // must hold, and the real brand comfort marker must agree.
  await p.goto(url,{waitUntil:"domcontentloaded"});
  assert(await p.evaluate(()=>!matchMedia("(prefers-reduced-motion: reduce)").matches));
  await p.locator('.brand-mark[data-motion="on"]').waitFor();
  await checkAtmosphere(p,1280,url);await checkJourney(p,1280,url,true);await checkSolarSystem(p,1280,url);assert.deepEqual(errors,[]);await p.close();
} finally {
  await browser.close();
}
