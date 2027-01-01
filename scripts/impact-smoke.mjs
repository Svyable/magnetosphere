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
} finally {
  await browser.close();
}
