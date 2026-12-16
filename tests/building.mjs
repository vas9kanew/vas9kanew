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
  if ((await exit.innerText()).includes("К выходу")) await exit.tap();
  await tap("В подъезд →");
  await page.locator(".hall-panel").waitFor();
  console.log(await page.locator(".landing-info").innerText());
  await page.waitForTimeout(900);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await tap("Поздороваться");
  await tap("К лифту");
  const levels = page.locator(".levels");
  const floor = await levels.locator("[aria-pressed=true]").innerText();
  await levels.locator("button:enabled").first().tap();
  await page
    .locator(".hall-doors button[data-home=true]")
    .waitFor({ state: "hidden" });
  await tap(floor);
  await page.locator(".hall-doors button[data-home=true]:enabled").tap();
  await tap("Войти домой");
  await exit.waitFor();
  console.log("home");
} finally {
  await browser.close();
}
