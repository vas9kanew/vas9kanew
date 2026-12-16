import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const p = await browser.newPage({
      locale: "ru-RU",
      viewport: { width, height },
      hasTouch: true,
    });
    const errors = [];
    p.on("response", (r) => {
      if (r.url().endsWith("session")) console.log("session", r.status());
    });
    p.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text());
    });
    p.setDefaultTimeout(60000);
    await p.goto(process.env.ORIGIN || "http://localhost:3000");
    const action = p.locator(".action");
    await action.waitFor();
    await p.waitForTimeout(1200);
    await p.screenshot({ path: "/tmp/room" + width + ".png" });
    await p.locator(".edit:not(.furnish)").tap();
    await p.locator(".plans button").nth(4).tap();
    await p.locator(".blueprint button").nth(2).tap();
    await p.locator(".row .action").tap();
    await p.getByText(/№2881/).waitFor();
    await action.tap();
    await p.getByText("Включить свет", { exact: true }).waitFor();
    await p.reload();
    await p.getByText("Включить свет", { exact: true }).waitFor();
    await p.locator(".settings").tap();
    await p.locator("select").first().selectOption("en");
    await p.locator("select").nth(1).selectOption("low");
    await p.getByLabel("Close").tap();
    await p.getByText("Turn light on").tap();
    await p.getByText("Turn light off").waitFor();
    await p.reload();
    await p.mouse.move(width * 0.4, height * 0.6);
    await p.mouse.down();
    await p.mouse.move(width * 0.51, height * 0.65, { steps: 3 });
    await p.mouse.up();
    await p.mouse.wheel(0, -100);
    await p.getByLabel("Reset camera").tap();
    assert.deepEqual(errors, []);
    console.log(width, "ok");
    await p.close();
  }
} finally {
  await browser.close();
}
