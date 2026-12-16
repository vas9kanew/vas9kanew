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
  const shot = async (name) => {
    console.log(name);
    if (process.env.SHOT) {
      await page.waitForTimeout(500);
      await page.screenshot({ path: process.env.SHOT + name + ".png" });
    }
  };
  async function edit() {
    if (!(await page.locator(".edit:not(.furnish)").isVisible()))
      await page.locator(".tool-toggle").tap();
    await tap("Планировки");
    await page.locator(".house-preview").waitFor();
  }
  await page.locator(".exit-flat:not(.stairs):enabled").waitFor();
  await edit();
  await shot("studio");
  await tap("Частные дома");
  await tap("Сканди");
  await shot("villa");
  await tap("Разрез");
  await shot("cut");
  await tap("Фасад");
  await tap("Начать стройку · 4 с");
  await page.locator(".estate progress").first().waitFor();
  await shot("building");
  await tap("Сдать дом");
  await tap("Пристройка");
  await page
    .getByText("Пристройка", { exact: true })
    .waitFor({ state: "hidden" });
  await tap("+ Этаж");
  await page.getByText("+ Этаж", { exact: true }).waitFor({ state: "hidden" });
  await tap("Фасад");
  await page
    .locator(".upgrades button", { hasText: "Фасад" })
    .waitFor({ state: "hidden" });
  await shot("raised");
  await tap("Заселиться");
  await page.locator(".estate").waitFor({ state: "hidden" });
  await edit();
  await tap("На второй этаж");
  await page.locator(".estate").waitFor({ state: "hidden" });
  await edit();
  await tap("На первый этаж");
  await page.locator(".estate").waitFor({ state: "hidden" });
  if (await page.locator(".edit:not(.furnish)").isVisible())
    await page.locator(".tool-toggle").tap();
  await page.getByRole("button", { name: "В сад →", exact: true }).waitFor();
  await shot("inside");
  await tap("В сад →");
  await page.locator(".hall-panel .home:enabled").waitFor();
  await shot("garden");
  await tap("Войти домой");
  await page.locator(".exit-flat:not(.stairs):enabled").waitFor();
  await edit();
  await tap("Квартиры");
  await tap("Террасы");
  await shot("block");
  await tap("Начать стройку · 4 с");
  await tap("Сдать дом");
  await tap("+ Подъезд");
  await tap("Подъезд 2");
  await tap("+ Этаж");
  await tap("5 эт.");
  await page.locator(".upgrades button").nth(2).tap();
  await shot("three");
  await tap("Заселиться");
  await page.locator(".estate").waitFor({ state: "hidden" });
  if (await page.locator(".edit:not(.furnish)").isVisible())
    await page.locator(".tool-toggle").tap();
  await tap("В подъезд →");
  await page.locator(".hall-panel .home:enabled").waitFor();
  await shot("gallery");
  await tap("Войти домой");
  await page.locator(".exit-flat:not(.stairs):enabled").waitFor();
  console.log("OK");
} finally {
  await browser.close();
}
