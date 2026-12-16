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
  await p.locator(".selection .begin:enabled").tap();
  await p.locator(".tool-toggle").tap();
  await p.locator(".edit:not(.furnish):enabled").click();
  await p.getByRole("button", { name: "Террасы", exact: true }).click();
  await p.getByText("Заселиться").click();
  await p.locator("header small").filter({ hasText: "Террасы" }).waitFor();
  await p.locator(".perspective").click();
  assert.match(await p.locator(".mark").innerText(), /\d{2}:\d{2}/);
  await p.locator(".furnish").click();
  await p.screenshot({ path: "/tmp/angle.png" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
