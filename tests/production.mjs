import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 320, height: 650 },
  locale: "ru",
  hasTouch: true,
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = async (name) => {
  if (process.env.SHOT)
    await page.screenshot({ path: process.env.SHOT + name + ".png" });
};
const click = async (name) =>
  page.getByRole("button", { name, exact: true }).tap();
async function open() {
  await page.locator(".vitals").waitFor();
  await page.locator(".tool-toggle").tap();
  await click("Грузовой двор");
  await page.locator(".freight .manifest").waitFor();
  assert.ok(
    await page
      .locator(".freight section")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
}
try {
  await page.goto(process.env.ORIGIN || "http://localhost:3000");
  await page.locator(".selection .begin:enabled").tap();
  await open();
  await click("Цеха");
  await page.locator(".request20").waitFor();
  await shot("need");
  await click("К импорту →");
  await click("Заказать · 8 🪙");
  await page.locator(".freight progress").waitFor();
  await click("Продать кооперативу · 11 🪙");
  await click("К рейсам →");
  await page.locator(".haulers").first().waitFor();
  await shot("orders");
  await page.getByRole("button", { name: "Везти лично" }).first().tap();
  await page.locator(".freight .haul").waitFor();
  console.log("Dispatched");
  await shot("road");
  await page.reload();
  await page.locator(".freight .haul").waitFor();
  console.log("Restored");
  await page.getByText(/Доставлено №/).waitFor({ timeout: 50000 });
  await page.locator(".freight-top").filter({ hasText: /113/ }).waitFor();
  await shot("arrived");
  await click("К производству →");
  await page
    .getByRole("button", { name: "Начать смену", exact: true })
    .waitFor();
  await shot("ready");
  await click("Начать смену");
  await page.locator(".plant progress").waitFor();
  console.log("Machine running");
  await shot("running");
  await page.reload();
  await page.getByText(/Выпущено × 5/).waitFor({ timeout: 50000 });
  await page.locator(".freight-top").filter({ hasText: /127/ }).waitFor();
  await shot("done");
  await click("Закрыть склад");
  await page.locator(".vitals").waitFor();
  assert.deepEqual(errors, []);
  console.log("Passed");
} catch (e) {
  await shot("error");
  console.log(await page.locator("body").innerText(), errors);
  throw e;
} finally {
  await browser.close();
}
