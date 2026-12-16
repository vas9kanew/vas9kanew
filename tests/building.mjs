import { chromium } from "playwright-core";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  const origin = process.env.ORIGIN || "http://localhost:3000";
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    locale: "ru",
  });
  page.setDefaultTimeout(60000);
  page.on("pageerror", console.error);
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 160));
  });
  const tap = async (s) => {
    console.log(s);
    await page.getByRole("button", { name: s, exact: true }).first().tap();
  };
  await page.goto(origin);
  await page.locator(".selection .begin:enabled").waitFor();
  await page.locator(".name-field input").fill("Алиса");
  await page.locator(".selection .begin").tap();
  const exit = page.locator(".exit-flat:enabled");
  await exit.waitFor();
  await page.waitForTimeout(2300);
  if (await page.locator(".beyond").count())
    throw Error("Detached preview found");
  if (process.env.SHOT)
    await page.screenshot({ path: process.env.SHOT + "-door.png" });
  await page.touchscreen.tap(185, 605);
  await page.locator(".hall-panel").waitFor();
  console.log(await page.locator(".landing-info").innerText());
  await page.waitForTimeout(900);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await tap("Поздороваться");
  await tap("К лифту");
  const levels = page.locator(".levels");
  const floor = await levels.locator("[aria-pressed=true]").innerText();
  await levels
    .locator("button")
    .nth(floor.startsWith("1") ? 2 : 0)
    .tap();

  const board = page.locator(".hall-panel .home:enabled");
  if (process.env.SHOT)
    await page.screenshot({ path: process.env.SHOT + "-lift.png" });
  await board.tap();
  await page.getByText("В пути…").waitFor();
  if (process.env.SHOT) {
    await page.waitForTimeout(570);
    await page.screenshot({ path: process.env.SHOT + "-ride.png" });
  }
  await page
    .locator(".hall-doors button[data-home=true]")
    .waitFor({ state: "hidden" });
  if (!floor.startsWith("1") && !floor.startsWith("3")) {
    await levels.locator("button").nth(2).tap();
    await board.tap();
    await page.getByText("В пути…").waitFor();
  }
  await tap(floor);
  await board.tap();
  await page.locator(".hall-doors button[data-home=true]:enabled").tap();
  await page
    .getByRole("button", { name: "Войти домой", exact: true, disabled: false })
    .waitFor();
  const n =
    Number(
      await page.locator(".hall-doors button[data-home=true]").innerText(),
    ) % 100;
  await page.touchscreen.tap([0, 133, 195, 195, 257][n], 308);
  await exit.waitFor();
  console.log("home");
} finally {
  await browser.close();
}
