// The local test server and this fixture must share a disposable PostgreSQL.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { Pool } from "pg";
import { storage } from "../build/server/storage.js";
import { hash } from "../build/server/accounts.js";
import { blockPlan } from "../build/shared/houses.js";
const url = process.env.TEST_DATABASE_URL,
  origin = process.env.ORIGIN;
assert(
  url &&
    origin &&
    ["localhost", "127.0.0.1"].includes(new URL(origin).hostname),
);
const token = randomBytes(32).toString("hex"),
  owner = hash(token);
const db = storage(url),
  pool = new Pool({ connectionString: url });
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const page = await b.newPage({
  viewport: { width: 320, height: 650 },
  locale: "ru",
  hasTouch: true,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(45000);
try {
  await db.create(owner);
  await db.customize(owner, "Test", 0);
  await pool.query(
    "UPDATE rooms SET player=(player-'decor')||$2::jsonb WHERE owner_hash=$1",
    [
      owner,
      {
        plan: blockPlan(5),
        lease: { floor: 1, door: 0, section: 1, floors: 6, site: 1 },
        hall: { floor: 1, x: 0, z: 0 },
        x: 0,
        z: -1,
      },
    ],
  );
  await page
    .context()
    .addCookies([{ name: "firstLight", value: token, url: origin }]);
  await page.goto(origin);
  const floor = (i) => page.locator(".levels button").nth(i - 1);
  for (const n of [6, 5, 2, 1]) {
    await floor(n).tap();
    await page
      .getByRole("button", { name: "Войти в лифт → " + n, exact: true })
      .tap();
    await page
      .locator('.levels button[aria-pressed="true"]')
      .filter({ hasText: String(n) })
      .waitFor();
    console.log("floor", n);
    if (process.env.SHOT)
      await page.screenshot({ path: process.env.SHOT + n + ".png" });
    assert(
      await page
        .locator(".levels button")
        .evaluateAll((nodes) =>
          nodes.every(
            (n) =>
              n.getBoundingClientRect().left >= 0 &&
              n.getBoundingClientRect().right <= innerWidth,
          ),
        ),
    );
  }
  await page.reload();
  await page
    .locator('.levels button[aria-pressed="true"]')
    .filter({ hasText: "1" })
    .waitFor();
  assert.deepEqual(errors, []);
  console.log("passed");
} catch (e) {
  console.error(errors, await page.locator("body").innerText());
  throw e;
} finally {
  await b.close();
  await db.close();
  await pool.end();
}
