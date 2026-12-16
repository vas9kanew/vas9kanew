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
  await tap("Включить авторежим");
  await page.locator(".team-route").waitFor();
  await shot("auto");
  await tap("Закрыть команду");
  await page.locator(".tool-toggle").tap();
  await tap("Жизнь квартала");
  await page.locator(".outputs").waitFor();
  await page.locator(".city-roster button").nth(1).tap();
  await shot("district");
  await tap("Закрыть квартал");
  await page.reload();
  await page.locator(".vitals").waitFor();
  await open();
  await page.locator(".team-top").filter({ hasText: /109/ }).waitFor();
  await tap("Перейти на ручной режим");
  await page.getByRole("button", { name: "Включить авторежим" }).waitFor();
  await shot("done");
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.log(errors, await page.locator("body").innerText());
  await shot("error");
  throw e;
} finally {
  await b.close();
}
