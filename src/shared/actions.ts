import {
  flat,
  rect,
  contains,
  distance as gap,
  north,
  original,
  route,
} from "./flat.js";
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
      const box = rect(item),
        { k: kind, w, d, angle } = box,
        x = c.x + box.x,
        z = c.z + box.z,
        key = c.id + ":" + i;
      const distance = gap(box, p.x - c.x, p.z - c.z);
      const near =
        contains(c, p.x - c.x, p.z - c.z, 0.01) && distance <= actions[kind][0];
      return { box, angle, key, kind, x, z, w, d, near, distance, c };
    }),
  );
}
export function approach(p: Player, key: string) {
  const o = things(p).find((a) => a.key === key);
  if (!o || o.near) return;
  const candidates = [];
  for (let i = -5; i <= 5; i++)
    for (let j = Math.ceil(north(o.c, i / 2) * 2 + 0.8); j <= 5; j++) {
      const x = o.c.x + i / 2,
        z = o.c.z + j / 2;
      if (!contains(o.c, i / 2, j / 2, 0.4)) continue;
      const edge = gap(o.box, i / 2, j / 2);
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
