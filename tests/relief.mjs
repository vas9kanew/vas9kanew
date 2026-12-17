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
  const open = async () => {
    await page.locator(".tool-toggle").tap();
    await tap("Моя команда");
  };
  await open();
  await tap("2");
  await shot("invite");
  await tap("Пригласить");
  await tap("Начать обучение · 10 с");
  const assign = page.getByRole("button", { name: /Назначить смену/ });
  await assign.waitFor();
  await shot("schedule");
  await assign.tap();
  await page.locator(".team-route").waitFor();
  const panel = page.locator(".team .release26");
  await panel.locator("summary").tap();
  await panel.locator(".quit26").waitFor();
  await panel.scrollIntoViewIfNeeded();
  assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await shot("shift");
  await panel.locator(".quit26").tap();
  await page.getByRole("button", { name: /Подтвердить уход/ }).tap();
  const slip = page.locator(".team .slip26");
  await slip.waitFor();
  assert.match(await slip.innerText(), /Доверие -[12]/);
  await slip.scrollIntoViewIfNeeded();
  await shot("paid");
  await tap("Закрыть команду");
  await page.reload();
  await page.locator(".vitals").waitFor();
  await open();
  await slip.waitFor();
  await tap("Закрыть команду");
  await page.locator(".tool-toggle").tap();
  await tap("Жизнь квартала");
  const stats = page.locator(".payroll26");
  await stats.waitFor();
  await stats.scrollIntoViewIfNeeded();
  await page.locator(".contract26").waitFor();
  await shot("city");
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.log(errors, await page.locator("body").innerText());
  await shot("error");
  throw e;
} finally {
  await b.close();
}
