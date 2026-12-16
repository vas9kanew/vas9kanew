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
    reducedMotion: "reduce",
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
  await tap("Улыбка");
  await page.locator(".selection .begin").tap();
  await page.locator(".guide").waitFor();
  await page.getByText("Алиса", { exact: true }).waitFor();
  await page.locator(".tool-toggle").tap();
  await page.locator(".pack-open:enabled").waitFor();
  await page.locator(".tool-toggle").tap();
  await page.locator(".vitals").tap();
  await page.locator(".vitals").tap();
  await page.locator(".guide").tap();
  await tap("Подойти →");
  await page.locator(".near").getByText("Открыть холодильник").tap();
  await page.getByRole("button", { name: /Овсяная каша/ }).tap();
  await tap("С собой · 0/8");
  await page.getByRole("button", { name: /Омлет/ }).tap();
  await page.getByText("С собой · 1/8").waitFor();
  await tap("Закрыть меню");
  await page.locator(".guide").tap();
  await page.locator(".journal").getByText("Рюкзак →").tap();
  await page.getByRole("button", { name: /Омлет/ }).tap();
  await page.locator(".cooler-empty").waitFor();
  await tap("Закрыть меню");
  await tap("Закрыть");
  await page.getByText("✓ 4/6").waitFor();
  await page.locator(".guide").tap();
  await tap("Подойти →");
  await page.locator(".near").getByText("Переодеться").tap();
  await page.locator(".outfit select").first().selectOption("2");
  await tap("Надеть");
  await tap("Закрыть");
  await page.getByText("✓ 5/6").waitFor();
  await page.locator(".guide").tap();
  await tap("Подойти →");
  await page.locator(".near").getByText("Лечь спать").tap();
  await tap("Позже");
  await tap("Свой путь");
  await tap("Экономный обмен +");
  const journey = page.locator(".hero-path[open]");
  await journey.getByText(/3800 ккал/).waitFor();
  if (process.env.SHOT)
    await page.screenshot({ path: process.env.SHOT + "food.png" });
  await journey.locator(".close").tap();
  await page.reload();
  await page.locator(".vitals").waitFor();
  await page.waitForTimeout(1200);
  if (await page.locator(".join[open],.selection,.life .guide").count())
    throw Error("Onboarding repeated");
  await tap("Свой путь");
  await journey.getByText(/3800 ккал/).waitFor();
  await tap("Вернуть все очки бесплатно");
  await tap("Выносливость +");
  await journey.getByText(/Расход энергии −5%/).waitFor();
  await journey.locator(".close").tap();
  await page.locator(".tool-toggle").tap();
  await tap("Настройки");
  await tap("В главное меню");
  await page.getByText("6 / 6").waitFor();
  await page.locator(".selection .begin").tap();
  await page.locator(".vitals").waitFor();
  await page.locator(".tool-toggle").tap();
  await tap("Настройки");
  await tap("Зарегистрироваться");
  const login = "demo" + Date.now(),
    password = crypto.randomUUID();
  const credentials = async () => {
    await page.locator("input[name=login]").fill(login);
    await page.locator("input[name=password]").fill(password);
    await page.locator("form .begin").tap();
    await page.getByText(login).waitFor();
    await page.getByText("6 / 6").waitFor();
    await page.getByText("Алиса", { exact: true }).waitFor();
  };
  await credentials();
  await tap("Выйти");
  await tap("Войти");
  await credentials();
  await page.setViewportSize({ width: 1220, height: 790 });
  await tap("Выйти");
  await page.getByText("Гостевой вход").waitFor();
  console.log("passed");
} finally {
  await browser.close();
}
