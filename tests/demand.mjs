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
  await page.locator(".city-roster button").first().tap();
  await tap("Покупатели");
  const row = page.locator(".retail-row").first();
  await row.waitFor();
  await shot("panel");
  await row.tap();
  await shot("detail");
  assert(
    await page
      .locator(".cityscroll")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  for (const name of [
    "Дефицит",
    "Избыток",
    "Все",
    "Обновить отчёт",
    "Жители",
    "Закрыть квартал",
  ])
    await tap(name);
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.log(errors, await page.locator("body").innerText());
  await shot("error");
  throw e;
} finally {
  await b.close();
}
