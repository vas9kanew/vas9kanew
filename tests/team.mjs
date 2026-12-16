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
  await shot("duty");
  await page.reload();
  await page.locator(".vitals").waitFor();
  await open();
  await tap("Собрать доход · 12 🪙");
  await page.locator(".team-report").waitFor();
  assert.match(await page.locator(".team-top").innerText(), /109/);
  await shot("done");
  await tap("Закрыть команду");
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.log(errors, await page.locator("body").innerText());
  await shot("error");
  throw e;
} finally {
  await b.close();
}
