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
  await tap("Баланс");
  const board = page.locator(".plan24");
  await board.waitFor();
  const fit = async () =>
    assert(
      await page
        .locator(".cityscroll")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
  await fit();
  await shot("demand");
  const initial = await page.locator(".plan-inventory").innerText();
  await tap("Выкупить всё");
  assert.equal(await page.locator(".plan-meter b").first().innerText(), "0");
  assert.equal(await page.locator(".plan-inventory").innerText(), initial);
  await tap("20 человек");
  await page.getByRole("combobox").selectOption("3");
  await page.locator(".plan-missing").waitFor();
  await page.locator(".plan-output").scrollIntoViewIfNeeded();
  await shot("shortage");
  await tap("Ягоды");
  await tap("Сырьё");
  await page.locator(".plan-raw").last().tap();
  await page.getByLabel("Пробный ввоз").selectOption("3");
  assert.match(await page.locator(".plan24").innerText(), /18 → 18/);
  await tap("Убрать всё");
  assert.match(await page.locator(".plan24").innerText(), /18 → 0/);
  await fit();
  await shot("raw");
  await tap("Город");
  await fit();
  await tap("Обновить отчёт");
  await page.locator(".citytop button:enabled").first().waitFor();
  await shot("city");
  await tap("Спрос");
  await page.locator(".plan-card").nth(1).scrollIntoViewIfNeeded();
  await shot("history");
  await tap("Жители");
  await page.locator(".city-roster").waitFor();
  await tap("Закрыть квартал");
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.log(errors, await page.locator("body").innerText());
  await shot("error");
  throw e;
} finally {
  await b.close();
}
