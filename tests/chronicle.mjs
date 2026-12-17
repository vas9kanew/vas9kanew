import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const page = await b.newPage({
  viewport: { width: 320, height: 650 },
  locale: "ru",
  hasTouch: true,
  reducedMotion: "reduce",
});
page.setDefaultTimeout(55000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const tap = async (name) => {
  console.log(name);
  await page.getByRole("button", { name, exact: true }).tap();
};
const shot = async (name) => {
  if (process.env.SHOT)
    await page.screenshot({ path: process.env.SHOT + name + ".png" });
};
try {
  await page.goto(process.env.ORIGIN || "http://localhost:3000");
  await page.locator(".selection .begin:enabled").tap();
  await page.locator(".vitals").waitFor();
  await page.locator(".tool-toggle").tap();
  await tap("Жизнь квартала");
  const log = page.locator(".chronicle");
  await log.locator("summary").tap();
  await log.scrollIntoViewIfNeeded();
  assert.ok(await log.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await shot("events");
  await log.locator(".filter27 button").last().tap();
  await log.scrollIntoViewIfNeeded();
  await page.locator(".needs27").waitFor();
  await shot("extra");
  const entry = log.locator(".log27 button").first();
  if (process.env.EXPECT_JOB) await entry.waitFor();
  if (await entry.count()) {
    const name = await entry.locator("b").innerText();
    await entry.tap();
    await page
      .locator(".citizen h2")
      .getByText(name, { exact: true })
      .waitFor();
    assert.ok(
      await log
        .locator(".hint27")
        .last()
        .evaluate((el) => getComputedStyle(el).position === "static"),
    );
    await shot("profile");
  }
  assert.deepEqual(errors, []);
  console.log("passed");
} finally {
  await b.close();
}
