import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const page = await b.newPage({
  viewport: { width: 390, height: 844 },
  locale: "ru",
  hasTouch: true,
  reducedMotion: "reduce",
});
page.setDefaultTimeout(30000);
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
  await tap("В подъезд →");
  await tap("К лифту");
  const floor = page.locator(".levels button[aria-pressed=true]");
  if (!(await floor.innerText()).startsWith("1")) {
    await page.locator(".levels button").first().tap();
    await tap("Войти в лифт → 1");
  }
  await tap("На улицу →");
  await page.locator(".open-map").waitFor();
  await shot("street");
  await tap("Карта");
  await page.locator(".stops button").first().tap();
  await shot("map");
  await tap("К остановке →");
  const depart = page.locator(".route-card[open] .depart:enabled");
  await depart.waitFor();
  console.log(await depart.innerText());
  await depart.tap();
  await page.locator(".route-live").waitFor();
  await shot("trip");
  await page.reload();
  await page.locator(".open-map").waitFor();
  await shot("there");
  await tap("Карта");
  await page.locator(".ways button").last().tap();
  await tap("На парковку →");
  await tap("Купить авто · 65 ●");
  await tap("Подтвердить · 65 ●");
  await depart.filter({ hasText: "Ехать" }).tap();
  await page.locator(".route-live").waitFor();
  await page.locator(".open-map").waitFor();
  await shot("car");
  assert.match(await page.locator(".landing-info").innerText(), /· (29|32) 🪙/);
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.log(errors, await page.locator("body").innerText());
  await shot("error");
  throw e;
} finally {
  await b.close();
}
