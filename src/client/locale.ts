export const ru = {
  title: "Первые шаги",
  place: "Спальня",
  off: "Выключить свет",
  on: "Включить свет",
  camera: "Вернуть камеру",
  connecting: "Подключение…",
  lost: "Восстанавливаем связь…",
  error: "Не удалось включить 3D. Проверьте поддержку WebGL 2.",
  settings: "Настройки",
  language: "Язык",
  graphics: "Графика",
  high: "Высокая",
  low: "Экономная",
  shirt: "Свитер",
  colors: "Рыжий|Бирюза|Сирень",
  inside: "Интерьер",
  above: "Сверху",
  help: "Нажмите на свободный пол, чтобы пройти по прямой. Потяните, чтобы осмотреться. Для приближения используйте колесо мыши или два пальца.",
  close: "Закрыть",
};
export const en: typeof ru = {
  title: "First Steps",
  place: "Bedroom",
  off: "Turn light off",
  on: "Turn light on",
  camera: "Reset camera",
  connecting: "Connecting…",
  lost: "Reconnecting…",
  error: "3D unavailable. Check WebGL 2 support.",
  settings: "Settings",
  language: "Language",
  graphics: "Graphics",
  high: "High",
  low: "Low power",
  shirt: "Sweater",
  colors: "Rust|Teal|Lilac",
  inside: "Interior",
  above: "Overhead",
  help: "Tap clear floor to walk in a straight line. Drag to look around. Scroll or pinch to zoom.",
  close: "Close",
};
export const locales = { ru, en };
export function language(
  pref: string | null,
  system: string,
): keyof typeof locales {
  return pref === "ru" || pref === "en"
    ? pref
    : system.toLowerCase().startsWith("ru")
      ? "ru"
      : "en";
}
