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
  const board = async () => {
    await page.locator(".tool-toggle").tap();
    await tap("Биржа труда");
    await page.locator(".job-offer").first().waitFor();
  };
  await board();
  await shot("home");
  await page.locator(".districts button[aria-pressed=false]").first().tap();
  await tap("Запомнить вакансию");
  await tap("В подъезд →");
  await tap("К лифту");
  const floor = page.locator(".levels button[aria-pressed=true]");
  if (!(await floor.innerText()).startsWith("1")) {
    await page.locator(".levels button").first().tap();
    await tap("Войти в лифт → 1");
  }
  await tap("На улицу →");
  await page.locator(".job-rides").waitFor();
  await shot("jobs");
  await tap("К остановке →");
  const depart = page
    .locator(".job-summary button:enabled")
    .filter({ hasText: "На смену" });
  await depart.waitFor();
  const fare = Number((await depart.innerText()).match(/[24]/)?.[0]);
  assert.ok(fare);
  await shot("depart");
  await depart.tap();
  await page.locator(".route-live").waitFor();
  await page.reload();
  await page.locator(".duty").waitFor();
  await shot("shift");
  await page
    .locator(".landing-info")
    .filter({ hasText: String(112 - fare) + " 🪙" })
    .waitFor();
  await shot("paid");
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.log(errors, await page.locator("body").innerText());
  await shot("error");
  throw e;
} finally {
  await b.close();
}
