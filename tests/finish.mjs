import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 610, height: 510 },
    locale: "ru",
  });
  p.on("pageerror", console.error);
  p.setDefaultTimeout(60000);
  await p.goto(process.env.ORIGIN || "http://localhost:3000");
  const click = (s) => p.locator(s).click();
  await p.locator(".furnish:enabled").waitFor();
  await p.screenshot({ path: "/tmp/walls.png" });
  await click(".furnish");
  const tile = p.getByLabel("Шахматы");
  await tile.click();
  await click(".history button:first-child");
  assert.equal(await tile.getAttribute("aria-pressed"), "false");
  await click(".history button:nth-child(2)");
  assert.equal(await tile.getAttribute("aria-pressed"), "true");
  await click(".paints button:nth-child(4)");
  await click(".history button:last-child");
  await p.locator(".returnStudio").waitFor();
  await p.screenshot({ path: "/tmp/try.png" });
  await click(".returnStudio");
  await click(".save");
  await p.locator(".studio").waitFor({ state: "detached" });
  await p.reload();
  await click(".furnish");
  assert.equal(await tile.getAttribute("aria-pressed"), "true");
  console.log("finish OK");
} finally {
  await browser.close();
}
