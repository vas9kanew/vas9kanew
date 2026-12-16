import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  const p = await browser.newPage({
    locale: "ru",
    viewport: { width: 900, height: 640 },
  });
  p.on("pageerror", console.error);
  p.setDefaultTimeout(50000);
  await p.goto(process.env.ORIGIN || "http://localhost:3600");
  await p.locator(".furnish:enabled").waitFor();
  await p.screenshot({ path: "/tmp/town.png" });
  assert.equal(await p.locator(".action").count(), 0);
  await p.locator(".furnish").click();
  await p.locator(".shelf").getByText("Лампа").click();
  const rect = await p.locator(".floor").boundingBox();
  await p.mouse.click(rect.x + rect.width * 0.32, rect.y + rect.height * 0.66);
  await p.locator(".save").click();
  await p.locator(".studio").waitFor({ state: "detached" });
  await p.getByText("Выключить лампу", { exact: true }).click();
  await p.getByText("Включить лампу", { exact: true }).waitFor();
  await p.screenshot({ path: "/tmp/lights.png" });
} finally {
  await browser.close();
}
