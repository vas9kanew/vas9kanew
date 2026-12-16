import { chromium } from "playwright-core";
import { strict as assert } from "node:assert";

const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  const origin = process.env.ORIGIN || "http://localhost:3000";
  const context = await b.newContext({
    viewport: { width: 390, height: 844 },
    locale: "ru",
    reducedMotion: "reduce",
  });
  const setup = await context.newPage();
  await setup.goto(origin);
  await setup.locator(".selection .begin:enabled").click();
  await setup.locator(".vitals").waitFor();
  await setup.close();
  for (const version of process.env.BASELINE
    ? ["old", "current"]
    : ["current"]) {
    const page = await context.newPage();
    const errors = [];
    page.setDefaultTimeout(60000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype;
      window.metrics = { calls: 0, contexts: 0 };
      const seen = new WeakSet();
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (...args) {
        const ctx = orig.apply(this, args);
        if (ctx && args[0] === "webgl2" && !seen.has(ctx)) {
          metrics.contexts++;
          seen.add(ctx);
        }
        return ctx;
      };
      for (const op of [
        "drawElements",
        "drawArrays",
        "drawElementsInstanced",
        "drawArraysInstanced",
      ]) {
        const fn = proto[op];
        proto[op] = function (...args) {
          if (this.canvas.closest("main")) metrics.calls++;
          return fn.apply(this, args);
        };
      }
    });
    await page.goto(version === "old" ? process.env.BASELINE : origin);
    if (version === "old")
      await page.locator(".selection .begin:enabled").click();
    await page
      .locator(".vitals")
      .waitFor({ timeout: 20000 })
      .catch(async (e) => {
        console.log(await page.locator("body").innerText());
        throw e;
      });
    await page.waitForTimeout(2500);
    const reset = () =>
      page.evaluate(() => {
        const result = { ...metrics };
        metrics.calls = 0;
        return result;
      });
    const first = await reset();
    await page.waitForTimeout(1300);
    const idle = await reset();
    await page.mouse.move(195, 425);
    const runs = [];
    for (const delta of [-45, 45, -45]) {
      await page.mouse.wheel(0, delta);
      await page.waitForTimeout(1200);
      runs.push((await reset()).calls);
    }
    console.log(version, { first, idle, runs });
    if (process.env.SHOT)
      await page.screenshot({ path: process.env.SHOT + version + ".png" });
    assert.equal(idle.calls, 0);
    assert.ok(runs.every((n) => n > 0));
    if (version === "current") assert.equal(first.contexts, 1);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await b.close();
}
