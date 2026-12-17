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
page.setDefaultTimeout(60000);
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
  const home = (await page.locator(".landing-info").innerText()).split(
    " · ",
  )[0];
  for (const district of ["Сосновый парк", "Причал", "Липовая", home]) {
    if ((await page.locator(".landing-info").innerText()).startsWith(district))
      continue;
    await tap("Карта");
    await page.locator(".stops button").filter({ hasText: district }).tap();
    if (await page.getByText("К остановке →", { exact: true }).isVisible())
      await tap("К остановке →");
    await page.locator(".route-card[open] .depart:enabled").tap();
    await page.locator(".route-live").waitFor();
    await page.locator(".open-map").waitFor();
    assert.ok(
      (await page.locator(".landing-info").innerText()).startsWith(district),
    );
    await shot(district);
    console.log(district);
  }
  await page.reload();
  await page.locator(".open-map").waitFor();
  assert.ok((await page.locator(".landing-info").innerText()).startsWith(home));
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.log(errors, await page.locator("body").innerText());
  await shot("error");
  throw e;
} finally {
  await b.close();
}
