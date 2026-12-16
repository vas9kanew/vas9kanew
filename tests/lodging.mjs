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
  await tap("Жильё");
  const panel = page.locator(".lease-board");
  await panel.waitFor();
  const check = async (s) =>
    assert(
      await page.locator(s).evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
  await check(".cityscroll");
  assert(
    await panel.evaluate(
      (el) =>
        el.querySelector(".rent-top").getBoundingClientRect().top >=
        el.getBoundingClientRect().top,
    ),
  );
  await shot("before");
  await tap("Предложить студию");
  await panel.getByText("Договор оформлен").waitFor();
  await shot("leased");
  await tap("Лев");
  await shot("bus");
  await tap("Закрыть квартал");
  await page.locator(".tool-toggle").tap();
  await tap("Моя команда");
  await tap("Пригласить");
  await page.locator(".personal22 summary").tap();
  await check(".team-scroll");
  await shot("dorm");
  await tap("Оплатить сутки · 6 🪙");
  await tap("Подтвердить · 6 🪙");
  await page.locator(".team-top").filter({ hasText: "94" }).waitFor();
  await page.reload();
  await page.locator(".vitals").waitFor();
  await page.locator(".tool-toggle").tap();
  await tap("Моя команда");
  await page.locator(".personal22 summary").tap();
  await page.getByText(/Оплачено ещё/).waitFor();
  await shot("paid");
  await tap("Закрыть команду");
  await page.locator(".tool-toggle").tap();
  await tap("Жизнь квартала");
  await tap("Жильё");
  await panel.getByText(/До продления/).waitFor();
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.log(errors, await page.locator("body").innerText());
  await shot("error");
  throw e;
} finally {
  await b.close();
}
