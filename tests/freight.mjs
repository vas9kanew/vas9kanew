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
  await shot("port");
  await page.locator(".goods").last().tap();
  await click("2");
  await click("Заказать · 42 🪙");
  await page.locator(".freight progress").waitFor();
  await shot("transit");
  console.log("Booked");
  await page.reload();
  await open();
  await click("Мой склад · 2/4");
  await page
    .locator(".freight .freight-top")
    .filter({ hasText: /58/ })
    .waitFor();
  console.log("Reload OK");
  await page.locator(".freight article .book").waitFor({ timeout: 75000 });
  await shot("arrival");
  await click("Продать кооперативу · 60 🪙");
  await page
    .locator(".freight .freight-top")
    .filter({ hasText: /118/ })
    .waitFor();
  await shot("sold");
  await click("Закрыть склад");
  assert.deepEqual(errors, []);
  console.log("Passed");
} catch (e) {
  await shot("error");
  console.log(await page.locator("body").innerText(), errors);
  throw e;
} finally {
  await browser.close();
}
