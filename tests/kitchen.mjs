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
  await tap("В подъезд →");
  await tap("К лифту");
  const floor = page.locator(".levels button[aria-pressed=true]");
  if (!(await floor.innerText()).startsWith("1")) {
    await page.locator(".levels button").first().tap();
    await tap("Войти в лифт → 1");
  }
  await tap("На улицу →");
  await page.locator(".open-map").waitFor();
  await tap("Лавка");
  await tap("Моё дело →");
  await page.locator(".k-intro").waitFor();
  await shot("intro");
  await tap("Открыть кухню · 30 🪙");
  await page.locator(".k-account").waitFor();
  await page
    .getByRole("button", { name: "Сделать самому" })
    .first()
    .scrollIntoViewIfNeeded();
  await shot("orders");
  await page.getByRole("button", { name: "Сделать самому" }).first().tap();
  await page.locator(".duty").waitFor();
  await page.reload();
  await page.locator(".k-open:enabled").tap();
  await tap("На полку · +36 🪙");
  await page.getByText(/Партия на полке/).waitFor();
  await shot("done");
  await tap("Забрать 42");
  await page
    .locator(".kitchen .grocer-head b")
    .filter({ hasText: "124" })
    .waitFor();
  await tap("Закрыть кухню");
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.log(errors, await page.locator("body").innerText());
  await shot("error");
  throw e;
} finally {
  await b.close();
}
