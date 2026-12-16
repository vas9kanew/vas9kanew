import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  for (const [width, height] of [
    [390, 844],
    [1050, 730],
  ]) {
    const p = await browser.newPage({
      locale: "ru-RU",
      viewport: { width, height },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e);
      errors.push(e);
    });
    p.setDefaultTimeout(50000);
    await p.goto(process.env.ORIGIN || "http://localhost:3000");
    await p.locator(".furnish").tap();
    await p.locator(".paints button").nth(4).tap();
    await p.locator(".shelf").getByText("Письменный стол").tap();
    await p.getByText("↻ 22,5°").tap();
    const bounds = await p.locator(".floor").boundingBox();
    await p.touchscreen.tap(
      bounds.x + bounds.width * 0.95,
      bounds.y + bounds.height * 0.46,
    );
    assert.equal(await p.locator(".save").isDisabled(), true);
    await p.touchscreen.tap(
      bounds.x + bounds.width * 0.225,
      bounds.y + bounds.height * 0.75,
    );
    assert.equal(await p.locator(".save").isEnabled(), true);
    await p.screenshot({ path: "/tmp/decor" + width + ".png" });
    console.log(width, await p.locator(".studioBottom").innerText());
    await p.locator(".save").tap();
    await p.locator(".studio").waitFor({ state: "detached" });
    await p.reload();
    await p.locator(".furnish").tap();
    assert.equal(
      await p.locator(".paints button").nth(4).getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(await p.locator(".floor button").count(), 4);
    assert.ok(
      (await p.locator(".floor button").last().getAttribute("style")).includes(
        "22.5deg",
      ),
    );
    assert.deepEqual(errors, []);
    console.log("saved", width);
    await p.close();
  }
} finally {
  await browser.close();
}
