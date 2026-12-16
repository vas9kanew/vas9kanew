export const ru = {
  title: "Первый свет",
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
  help: "Потяните, чтобы осмотреться. Для приближения используйте колесо мыши или два пальца.",
  close: "Закрыть",
};
export const en: typeof ru = {
  title: "First Light",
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
  help: "Drag to look around. Scroll or pinch to zoom.",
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
