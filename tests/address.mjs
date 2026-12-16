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
const mailbox = async () => {
  await page.locator(".tool-toggle").tap();
  await tap("Мой адрес");
  await page.locator(".address-book[open]").waitFor();
};
try {
  await page.goto(process.env.ORIGIN || "http://localhost:3000");
  await page.locator(".selection .begin:enabled").tap();
  await page.locator(".vitals").waitFor();
  await mailbox();
  const originStudio = await page.locator(".address-banner > b").innerText();
  const city = page
    .locator(".listing")
    .filter({ hasText: "Городской" })
    .first();
  await city.waitFor();
  await shot("directory");
  await city.tap();
  await page
    .locator(".estate .upgrades button")
    .filter({ hasText: "3 комн." })
    .tap();
  await shot("home");
  await tap("Снять квартиру · 24 ●");
  await tap("Подтвердить · 24 ●");
  await page.locator(".estate").waitFor({ state: "hidden" });
  await page.reload();
  await page.locator(".vitals").waitFor();
  await mailbox();
  await page.getByText("76 ●", { exact: true }).waitFor();
  await page.getByText(/Оплачено · чек/).waitFor();
  await shot("paid");
  const vacancy = page.locator(".listing").filter({ hasText: originStudio });
  await vacancy.waitFor();
  await vacancy.tap();
  await page.getByRole("button", { name: "Снять студию · 8" }).waitFor();
  await shot("vacant");
  await tap("Вернуться в бесплатную студию");
  await tap("Вернуться в студию");
  await page.getByText(/Ключи сданы/).waitFor();
  assert.equal(
    await page.locator(".address-banner > b").innerText(),
    originStudio,
  );
  await tap("Закрыть адрес");
  await page.locator(".address-book").waitFor({ state: "hidden" });
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.log(errors, await page.locator("body").innerText());
  await shot("error");
  throw e;
} finally {
  await b.close();
}
