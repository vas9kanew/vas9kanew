import { designs } from "../build/shared/estate.js";
import { chromium } from "playwright-core";
import { things, approach } from "../build/shared/actions.js";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  const page = await browser.newPage({
    locale: "ru",
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  page.on("pageerror", console.error);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(process.env.ORIGIN || "http://localhost:3000");
  await page.locator(".begin:enabled").first().tap();
  await page.locator(".guide").waitFor();
  async function send(intent) {
    return page.evaluate(
      (intent) =>
        new Promise((resolve, reject) => {
          const socket = new WebSocket(
            location.origin.replace("http", "ws") + "/play",
          );
          let sent = false;
          socket.onerror = reject;
          socket.onmessage = ({ data }) => {
            const { state } = JSON.parse(data);
            if (!sent && intent) {
              sent = true;
              socket.send(
                JSON.stringify({ ...intent, revision: state.revision }),
              );
            } else {
              socket.close();
              resolve(state);
            }
          };
        }),
      intent,
    );
  }
  async function near(kind) {
    const { player } = await send(null);
    const item = things(player).find((o) => o.kind === kind);
    if (!item.near) {
      const { x, z } = approach(player, item.key);
      await send({ type: "walk", x, z });
    }
  }
  page.setDefaultTimeout(45000);
  const tap = async (name) => {
    console.log(name);
    await page.getByRole("button", { name, exact: true }).tap();
  };
  const built = await send({
    type: "estate",
    action: "build",
    site: 0,
    value: designs(0)[0],
  });
  const site = built.player.site.id;
  await page.waitForTimeout(4200);
  await send({ type: "estate", action: "finish", site, value: 0 });
  await send({ type: "estate", action: "move", site, value: 1101 });
  await page.locator(".tool-toggle").tap();
  await near("sofa");
  const take = page.locator(".near .take", { hasText: "Диван" });
  await take.waitFor();
  await take.tap();
  await page.waitForTimeout(3200);
  assert.equal((await send(null)).player.gear?.bag.length ?? 0, 0);
  const pt = async (loc) => {
    const b = await loc.boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const cdp = await page.context().newCDPSession(page);
  const touch = async (type, xy) =>
    cdp.send("Input.dispatchTouchEvent", {
      type: "touch" + type,
      touchPoints: xy ? [{ x: xy[0], y: xy[1] }] : [],
    });
  await touch("Start", await pt(take));
  await page.waitForTimeout(3400);
  await touch("End");
  await take.waitFor({ state: "detached" });
  console.log("held");
  await tap("Рюкзак");
  const sofa = page.locator(".parcel");
  await sofa.waitFor();
  const cell = (n) => page.locator(".pack-grid button:not(.parcel)").nth(n);
  await touch("Start", await pt(cell(0)));
  await touch("Move", await pt(cell(5)));
  await page.locator(".drop-mark").waitFor();
  await touch("End");
  await page.waitForFunction(
    () => document.querySelector(".parcel")?.style.gridRowStart === "2",
  );
  assert.equal((await send(null)).player.gear.bag[0].at, 5);
  console.log("moved");
  await tap("Поставить в комнате");
  await tap("Отмена");
  assert.equal((await send(null)).player.gear.bag.length, 1);
  await sofa.tap();
  await tap("Поставить в комнате");
  await tap("Примерить 3D");
  await page.locator(".returnStudio").tap();
  const floor = page.locator(".floor");
  const rect = await floor.boundingBox();
  await page.touchscreen.tap(rect.x + 4, rect.y + 4);
  assert(await page.locator(".save").isDisabled());
  await page.getByRole("button", { name: /Назад/ }).tap();
  await tap("Поставить");
  await floor.waitFor({ state: "detached" });
  const p = (await send(null)).player;
  assert.equal(p.gear.bag.length, 0);
  assert.equal(things(p).filter((o) => o.kind === "sofa").length, 1);
  assert.deepEqual(errors, []);
  console.log("passed");
} finally {
  await browser.close();
}
