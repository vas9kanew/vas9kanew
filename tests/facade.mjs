import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  const p = await browser.newPage({
    locale: "ru",
    viewport: { width: 950, height: 680 },
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  await p.goto(process.env.ORIGIN || "http://localhost:3000");
  await p.locator(".edit:not(.furnish):enabled").click();
  await p.locator(".plans button").nth(17).click();
  await p.getByText("Заселиться").click();
  await p.locator("header small").filter({ hasText: "12241" }).waitFor();
  await p.locator(".perspective").click();
  for (const label of ["День", "Вечер", "Ночь", "Утро"]) {
    const btn = p.locator(".mark");
    assert.ok((await btn.innerText()).includes(label));
    await p.waitForTimeout(650);
    await p.screenshot({ path: "/tmp/facade" + label + ".png" });
    await btn.click();
  }
  await p.locator(".furnish").click();
  await p.screenshot({ path: "/tmp/angle.png" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
