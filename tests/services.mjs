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
  await tap("Биржа труда");
  await page.locator(".job-offer").first().waitFor();
  await tap("Городские службы");
  await page
    .locator(".service-banner strong")
    .filter({ hasText: /\d/ })
    .waitFor();
  if (await page.locator(".repair-empty").count()) {
    await shot("empty");
    await tap("Перейти к жилью →");
    await tap("Предложить студию");
    await page.getByText("Договор оформлен").waitFor();
    await tap("Закрыть квартал");
  }
  await page.locator(".repair-pick").waitFor();
  const check = async () =>
    assert(
      await page
        .locator(".service-list")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
  await check();
  await shot("board");
  const value = async (sel) =>
    Number((await page.locator(sel).innerText()).match(/\d+/)[0]);
  const before = await value(".service-banner strong"),
    wage = await value(".repair-terms b");
  await tap("Взять заказ");
  await page.locator(".repair-active").waitFor();
  assert.equal(await value(".service-banner strong"), before - wage);
  await shot("progress");
  await page.reload();
  await page.locator(".vitals").waitFor();
  await page.locator(".repair-active, .repair-paid").first().waitFor();
  await page.locator(".repair-paid").waitFor();
  assert.equal(await value(".repair-paid b"), wage);
  await page
    .locator(".service-banner strong")
    .filter({ hasText: /\d/ })
    .waitFor();
  await check();
  await shot("paid");
  await tap("Закрыть биржу");
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.log(errors, await page.locator("body").innerText());
  await shot("error");
  throw e;
} finally {
  await b.close();
}
