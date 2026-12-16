import {
  flat,
  contains,
  original,
  problem,
  north,
  type Piece,
} from "./flat.js";
import { things } from "./actions.js";
import { isFood, type Food } from "./food.js";
import type { Player } from "./layout.js";

import { pantry } from "./market.js";
export const coolerLimit = 8,
  weightLimit = 100;
export type Look = {
  face: number;
  skin: number;
  hair: number;
  top: number;
  bottom: number;
  hat: number;
};
export const wardrobe = {
  face: [
    ["Веснушки", "Freckles"],
    ["Улыбка", "Smile"],
    ["Очки", "Glasses"],
  ],
  skin: [
    ["Персик", "Peach"],
    ["Мёд", "Honey"],
    ["Каштан", "Chestnut"],
    ["Какао", "Cocoa"],
  ],
  hair: [
    ["Каштановые волны", "Chestnut waves"],
    ["Светлая чёлка", "Blond fringe"],
    ["Тёмные кудри", "Dark curls"],
    ["Рыжий пучок", "Auburn bun"],
  ],
  top: [
    ["Терракота", "Terracotta"],
    ["Морская волна", "Teal"],
    ["Сирень", "Lilac"],
    ["Куртка пилота", "Flight jacket"],
    ["Морской джемпер", "Sailor knit"],
  ],
  bottom: [
    ["Джинсы", "Jeans"],
    ["Чиносы", "Chinos"],
    ["Карго", "Cargo pants"],
  ],
  hat: [
    ["Без шапки", "Bareheaded"],
    ["Кепка", "Cap"],
    ["Бини", "Beanie"],
    ["Панама", "Bucket hat"],
  ],
};
export const parts = Object.keys(wardrobe) as (keyof Look)[];
export function bonus(l: Look) {
  return (l.top >= 3 ? 4 : 0) + (l.bottom === 2 ? 2 : 0) + (l.hat ? 2 : 0);
}
export function validLook(l: Look) {
  return (
    l &&
    typeof l === "object" &&
    Object.keys(l).length === parts.length &&
    parts.every(
      (k) => Number.isInteger(l[k]) && l[k] >= 0 && l[k] < wardrobe[k].length,
    )
  );
}
export const cargo: Record<string, [number, number, number]> = {
  sofa: [3, 2, 60],
  bed: [3, 2, 65],
  desk: [2, 2, 32],
  seat: [2, 1, 10],
  coffee: [2, 1, 14],
  lamp: [1, 1, 4],
  tv: [2, 1, 17],
  bench: [2, 1, 18],
  chest: [2, 2, 35],
  smallChest: [1, 2, 15],
  books: [3, 1, 36],
  table: [2, 2, 30],
  book: [1, 1, 1],
  flask: [1, 1, 1],
};
type Hand = "left" | "right";
export type Parcel = {
  kind: string;
  at: number;
  turned: boolean;
  active?: boolean;
};
export type Gear = {
  look: Look;
  left: string;
  right: string;
  bag: Parcel[];
  cooler: Food[];
};
export function gear(p: Player): Gear {
  return (
    p.gear ?? {
      look: { face: 0, skin: 0, hair: 0, top: p.shirt, bottom: 0, hat: 0 },
      left: "book",
      right: "flask",
      bag: [],
      cooler: [],
    }
  );
}
export function weight(g: Gear) {
  return g.bag.reduce(
    (sum, i) => sum + cargo[i.kind][2],
    Number(!!g.left) + Number(!!g.right),
  );
}
export function size(item: Parcel) {
  const [w, h] = cargo[item.kind];
  return item.turned ? [h, w] : [w, h];
}
export function cells(item: Parcel) {
  const [w, h] = size(item);
  return Array.from(
    { length: w * h },
    (_, i) => item.at + (i % w) + Math.floor(i / w) * 4,
  );
}
export function fits(bag: Parcel[], item: Parcel) {
  const [w, h] = size(item);
  return (
    item.at >= 0 &&
    (item.at % 4) + w <= 4 &&
    Math.floor(item.at / 4) + h <= 3 &&
    !bag.flatMap(cells).some((n) => cells(item).includes(n))
  );
}
export function pack(g: Gear, kind: string, active?: boolean) {
  if (!Object.hasOwn(cargo, kind) || weight(g) + cargo[kind][2] > weightLimit)
    return;
  for (const turned of [false, true])
    for (let at = 0; at < 12; at++) {
      const item = { kind, turned, at, active };
      if (fits(g.bag, item)) return { ...g, bag: [...g.bag, item] };
    }
}
export type EquipmentAction =
  | { type: "dress"; look: Look }
  | { type: "take"; key: string }
  | { type: "store"; hand: Hand }
  | { type: "carry"; index: number; hand: Hand }
  | {
      type: "place";
      index: number;
      room: number;
      x: number;
      z: number;
      turn: number;
    }
  | { type: "arrange"; index: number; at: number; turned: boolean }
  | { type: "unpack"; key: string }
  | { type: "provision"; key: string; food: Food }
  | { type: "snack"; index: number };
export function gearCommand(c: any) {
  const index = Number.isInteger(c.index) && c.index >= 0 && c.index < 12,
    hand = c.hand === "left" || c.hand === "right";
  const key = typeof c.key === "string" && /^[0-5]:([0-9]|1[01])$/.test(c.key);
  const count = Object.keys(c).length;
  switch (c.type) {
    case "dress":
      return count === 3 && validLook(c.look);
    case "take":
      return count === 3 && key;
    case "store":
      return count === 3 && hand;
    case "carry":
      return count === 4 && index && hand;
    case "place":
      return (
        count === 7 &&
        index &&
        Number.isInteger(c.room) &&
        c.room >= 0 &&
        c.room < 6 &&
        [c.x, c.z, c.turn].every(
          (n) => Number.isFinite(n) && Number.isInteger(n * 4),
        ) &&
        c.turn >= 0 &&
        c.turn < 4
      );
    case "unpack":
      return key && count === 3;
    case "snack":
      return count === 3 && index;
    case "arrange":
      return (
        count === 5 &&
        index &&
        Number.isInteger(c.at) &&
        c.at >= 0 &&
        c.at < 12 &&
        typeof c.turned === "boolean"
      );
    case "provision":
      return count === 4 && key && isFood(c.food);
    default:
      return false;
  }
}
export function equip(
  p: Player,
  c: Exclude<EquipmentAction, { type: "snack" }>,
): Player | undefined {
  const g = gear(p);
  const update = (next?: Gear) => (next ? { ...p, gear: next } : undefined);
  if (c.type === "dress") {
    if (
      !validLook(c.look) ||
      !things(p).some((o) => o.kind === "chest" && o.near)
    )
      return;
    return update({ ...g, look: c.look });
  }
  if (c.type === "unpack") {
    if (
      !g.cooler.length ||
      !things(p).some((o) => o.key === c.key && o.kind === "fridge" && o.near)
    )
      return;
    const stock = pantry(p);
    for (const id of g.cooler) stock[id]++;
    return { ...p, pantry: stock, gear: { ...g, cooler: [] } };
  }
  if (c.type === "provision") {
    if (
      !isFood(c.food) ||
      g.cooler.length >= coolerLimit ||
      !things(p).some((o) => o.key === c.key && o.kind === "fridge" && o.near)
    )
      return;
    const stock = pantry(p);
    if (stock[c.food] <= 0) return;
    stock[c.food]--;
    return {
      ...p,
      pantry: stock,
      gear: { ...g, cooler: [...g.cooler, c.food] },
    };
  }
  if (c.type === "store")
    return update(pack({ ...g, [c.hand]: "" }, g[c.hand]));
  if (c.type === "take") {
    const o = things(p).find((t) => t.key === c.key && t.near);
    if (!o) return;
    const next = pack(g, o.kind, p.used?.[o.key]);
    if (!next) return;
    const room = o.c.id,
      finish = p.decor?.[room] ?? original(room),
      index = Number(o.key.split(":")[1]);
    const used = { ...p.used };
    for (let i = index; i < finish.items.length; i++) {
      const key = room + ":" + i,
        value = p.used?.[room + ":" + (i + 1)];
      if (value === undefined) delete used[key];
      else used[key] = value;
    }
    return {
      ...p,
      gear: next,
      used,
      decor: {
        ...p.decor,
        [room]: {
          ...finish,
          items: finish.items.filter((_, i) => i !== index),
        },
      },
    };
  }
  const item = g.bag[c.index];
  if (!item) return;
  const bag = g.bag.filter((_, i) => i !== c.index);
  if (c.type === "arrange") {
    const moved = { ...item, at: c.at, turned: c.turned };
    if (!fits(bag, moved)) return;
    return update({
      ...g,
      bag: g.bag.map((v, i) => (i === c.index ? moved : v)),
    });
  }
  const portable = item.kind === "book" || item.kind === "flask";
  if (c.type === "carry") {
    if (!portable || g[c.hand]) return;
    return update({ ...g, bag, [c.hand]: item.kind });
  }
  if (portable) return;
  const cell = currentRoom(p);
  if (!cell || cell.id !== c.room) return;
  const room = cell.id,
    finish = p.decor?.[room] ?? original(room);
  const piece: Piece = [item.kind, c.x, c.z, c.turn];
  const placed = { ...finish, items: [...finish.items, piece] };
  if (problem(p.plan ?? 0, room, placed, p, p.decor)) return;
  const used = { ...p.used };
  if (item.active !== undefined)
    used[room + ":" + finish.items.length] = item.active;
  return {
    ...p,
    gear: { ...g, bag },
    used,
    decor: { ...p.decor, [room]: placed },
  };
}
export function currentRoom(p: Player) {
  return flat(p.plan ?? 0).find((q) => contains(q, p.x - q.x, p.z - q.z, 0.01));
}
export function suggestSpot(p: Player, kind: string): Piece {
  const cell = currentRoom(p);
  if (cell) {
    const room = cell.id,
      finish = p.decor?.[room] ?? original(room);
    if (finish.items.length < 12)
      for (const turn of [0, 1])
        for (let x = -2.5; x <= 2.5; x += 0.5)
          for (let z = Math.ceil(2 * north(cell, x)) / 2; z <= 2.5; z += 0.5) {
            const piece: Piece = [kind, x, z, turn];
            if (
              !problem(
                p.plan ?? 0,
                room,
                { ...finish, items: [...finish.items, piece] },
                p,
                p.decor,
              )
            )
              return piece;
          }
  }
  return [kind, 0, 0, 0];
}
