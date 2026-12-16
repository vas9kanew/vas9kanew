import { flat, footprint, original, route } from "./flat.js";
import type { Player } from "./layout.js";
export const actions: Record<string, [number, string, string, string, string]> =
  {
    lamp: [1.25, "Включить лампу", "Выключить лампу", "Lamp on", "Lamp off"],
    tv: [1.45, "Включить ТВ", "Выключить ТВ", "TV on", "TV off"],
    desk: [
      1.1,
      "Включить монитор",
      "Выключить монитор",
      "Monitor on",
      "Monitor off",
    ],
    bed: [
      1,
      "Расстелить плед",
      "Сложить плед",
      "Spread blanket",
      "Fold blanket",
    ],
    sofa: [
      1,
      "Разложить подушки",
      "Убрать подушки",
      "Add cushions",
      "Remove cushions",
    ],
    seat: [
      1,
      "Положить подушку",
      "Убрать подушку",
      "Add cushion",
      "Remove cushion",
    ],
    bench: [
      1,
      "Положить сумку",
      "Забрать сумку",
      "Put bag down",
      "Pick up bag",
    ],
    coffee: [1, "Поставить чай", "Убрать чай", "Serve tea", "Clear tea"],
    table: [1.1, "Накрыть стол", "Убрать посуду", "Set table", "Clear dishes"],
    books: [1.1, "Взять книгу", "Вернуть книгу", "Take book", "Return book"],
    counter: [
      0.95,
      "Включить плиту",
      "Выключить плиту",
      "Stove on",
      "Stove off",
    ],
    sink: [0.9, "Открыть кран", "Закрыть кран", "Tap on", "Tap off"],
    tub: [1, "Добавить пену", "Смыть пену", "Add bubbles", "Rinse bubbles"],
    wc: [0.9, "Закрыть крышку", "Поднять крышку", "Close lid", "Raise lid"],
    fridge: [
      1,
      "Открыть холодильник",
      "Закрыть холодильник",
      "Open fridge",
      "Close fridge",
    ],
    chest: [
      1,
      "Открыть комод",
      "Закрыть комод",
      "Open dresser",
      "Close dresser",
    ],
    smallChest: [
      1,
      "Выдвинуть ящик",
      "Задвинуть ящик",
      "Open drawer",
      "Close drawer",
    ],
  };
export function things(p: Player) {
  return flat(p.plan ?? 0).flatMap((c) =>
    (p.decor?.[c.id] ?? original(c.id)).items.map((item, i) => {
      const [kind, a, b, w, d] = footprint(item);
      const x = c.x + a,
        z = c.z + b,
        key = c.id + ":" + i;
      const distance = Math.hypot(
        Math.max(0, Math.abs(p.x - x) - w / 2),
        Math.max(0, Math.abs(p.z - z) - d / 2),
      );
      const near =
        Math.abs(p.x - c.x) < 3 &&
        Math.abs(p.z - c.z) < 3 &&
        distance <= actions[kind][0];
      return { key, kind, x, z, w, d, near, distance, c };
    }),
  );
}
export function approach(p: Player, key: string) {
  const o = things(p).find((a) => a.key === key);
  if (!o || o.near) return;
  const candidates = [];
  for (let i = -5; i <= 5; i++)
    for (let j = -5; j <= 5; j++) {
      const x = o.c.x + i / 2,
        z = o.c.z + j / 2;
      const edge = Math.hypot(
        Math.max(0, Math.abs(x - o.x) - o.w / 2),
        Math.max(0, Math.abs(z - o.z) - o.d / 2),
      );
      if (edge >= 0.32 && edge <= actions[o.kind][0])
        candidates.push({
          x,
          z,
          cost: edge * 3 + Math.hypot(x - p.x, z - p.z),
        });
    }
  return candidates
    .sort((a, b) => a.cost - b.cost)
    .find((q) => route(p.plan ?? 0, p, q, p.decor).length);
}
