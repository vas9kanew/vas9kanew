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
  const shot = async (name) => {
    console.log(name);
    if (process.env.SHOT) {
      await page.waitForTimeout(450);
      await page.screenshot({ path: process.env.SHOT + name + ".png" });
    }
  };
  await tap("В подъезд →");
  await tap("Поздороваться");
  await shot("hall-wave");
  await tap("К лифту");
  const floors = page.locator(".levels");
  const home = await floors.locator("[aria-pressed=true]").innerText();
  const board = page.locator(".hall-panel .home:enabled");
  if (!home.startsWith("1")) {
    await floors.locator("button").first().tap();
    await board.tap();
  }
  await tap("На улицу →");
  await page.locator(".street").waitFor();
  await shot("home");
  await page.locator(".locals summary").tap();
  await shot("list");
  await page.locator(".locals summary").tap();
  await tap("Помахать");
  await shot("wave");
  await page
    .getByRole("button", { name: "Помахать", exact: true, disabled: false })
    .waitFor();
  await tap("Помахать");
  await shot("again");
  await tap("Мастерская");
  await page.locator(".street .home:enabled").waitFor();
  await shot("work");
  await tap("Помахать");
  await shot("wave-work");
  await tap("Взять посылку для лавки");
  await tap("Отнести в лавку →");
  await tap("Передать посылку");
  await tap("Ягоды дня · взять пробу");
  await shot("shop");
  await tap("Купить продукты");
  await tap("Добавить Омлет");
  await tap("Добавить Омлет");
  await shot("basket");
  await tap("Купить · 18 🪙");
  await page.locator(".ticket").waitFor();
  await shot("receipt");
  await tap("Закрыть лавку");
  await tap("Работа в лавке →");
  await page.locator(".jobs-list article button:enabled").first().waitFor();
  await shot("jobs");
  await tap("Начать смену");
  await page.locator(".duty").waitFor();
  await shot("duty");
  await page.locator(".payslip").waitFor();
  await shot("paid");
  await tap("К дому");
  await tap("В подъезд");
  if (!home.startsWith("1")) {
    await tap(home);
    await board.tap();
  }
  await page.locator(".hall-doors button[data-home=true]:enabled").tap();
  await tap("Войти домой");
  await exit.waitFor();
  console.log("OK");
} finally {
  await browser.close();
}
