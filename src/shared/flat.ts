export const shapes = [
  "111/111",
  "1111/1100",
  "1111/0110",
  "1111/0011",
  "110/111/010",
  "010/111/110",
  "110/011/011",
  "011/110/110",
  "100/111/101",
  "101/111/010",
  "11/11/11",
  "100/111/011",
  "011/111/100",
  "010/111/101",
  "110/110/011",
  "011/011/110",
];
export const names = {
  ru: ["Гостиная", "Спальня", "Кабинет", "Кухня", "Ванная", "Прихожая"],
  en: ["Lounge", "Bedroom", "Study", "Kitchen", "Bath", "Hall"],
};
export const colors = [
  "#568981",
  "#b67552",
  "#667d9c",
  "#da9d42",
  "#529db1",
  "#947268",
];
export const count = shapes.length * 720;
export function order(n: number) {
  const left = [0, 1, 2, 3, 4, 5],
    out = [];
  for (let i = 6; i; i--) {
    out.push(left.splice(n % i, 1)[0]);
    n = Math.floor(n / i);
  }
  return out;
}
export function encode(seq: number[]) {
  const left = [0, 1, 2, 3, 4, 5];
  let result = 0,
    k = 1;
  for (const a of seq) {
    const i = left.indexOf(a);
    result += k * i;
    k *= left.length;
    left.splice(i, 1);
  }
  return result;
}
export const objects: [string, number, number, number, number][][] = [
  [
    ["sofa", -1.63, -2.12, 2.24, 1],
    ["coffee", -1.62, -0.91, 1.26, 0.6],
    ["tv", 1.79, 2.42, 1.95, 0.62],
  ],
  [
    ["bed", -1.78, -1.68, 1.77, 2.44],
    ["lamp", 1.12, -2.43, 0.64, 0.68],
    ["chest", 1.85, 2.42, 1.75, 0.67],
  ],
  [
    ["desk", -1.73, -2.35, 2.03, 0.86],
    ["seat", -1.71, -1.44, 0.78, 0.76],
    ["books", 1.74, 2.49, 2, 0.58],
  ],
  [
    ["counter", -1.71, -2.39, 2.16, 0.87],
    ["fridge", 1.98, -2.37, 1, 0.95],
    ["table", 1.65, 1.6, 1.67, 1.62],
  ],
  [
    ["tub", -1.82, -1.65, 1.35, 2.18],
    ["sink", 1.85, 2.36, 1.56, 0.88],
    ["wc", 2.19, -2.16, 0.75, 1.12],
  ],
  [
    ["books", -1.69, -2.42, 2, 0.58],
    ["bench", 1.63, 2.36, 1.91, 0.76],
    ["smallChest", -2.14, 1.84, 1.17, 0.67],
  ],
];
export function flat(plan: number) {
  const seq = order(plan % 720),
    cells: { x: number; z: number; id: number }[] = [];
  shapes[Math.floor(plan / 720)].split("/").forEach((row, z) =>
    [...row].forEach((c, x) => {
      if (c === "1") cells.push({ x: x * 6, z: z * 6, id: seq[cells.length] });
    }),
  );
  return cells;
}
export type Point = { x: number; z: number };
export function entry(plan: number, index: number) {
  const { x, z } = flat(plan)[index];
  return { x, z };
}
const cache = new Map<string, Set<number>>();
const key = (x: number, z: number) => x * 200 + z;
function grid(plan: number, decor?: Decor) {
  const signature = plan + JSON.stringify(decor ?? {});
  const cached = cache.get(signature);
  if (cached) return cached;
  const cells = flat(plan),
    open = new Set<number>();
  for (const { x, z, id } of cells) {
    const boxes = decor?.[id]?.items.map(footprint) ?? objects[id];
    for (let i = -5; i <= 5; i++)
      for (let j = -5; j <= 5; j++) {
        const a = i / 2,
          b = j / 2;
        if (Math.abs(a - 2.35) < 0.7 && Math.abs(b + 1.02) < 0.7) continue;
        if (
          boxes.some(
            ([, u, v, w, h]) =>
              Math.abs(a - u) < w / 2 + 0.32 && Math.abs(b - v) < h / 2 + 0.32,
          )
        )
          continue;
        open.add(key(x * 2 + i, z * 2 + j));
      }
    for (const c of cells) {
      if (c.x === x + 6 && c.z === z) open.add(key(x * 2 + 6, z * 2));
      if (c.z === z + 6 && c.x === x) open.add(key(x * 2, z * 2 + 6));
    }
  }
  if (cache.size >= 64) cache.delete(cache.keys().next().value!);
  cache.set(signature, open);
  return open;
}
export function route(plan: number, start: Point, end: Point, decor?: Decor) {
  if (Math.abs(end.x) > 24 || Math.abs(end.z) > 24) return [];
  const open = grid(plan, decor),
    from = key(start.x * 2, start.z * 2),
    to = key(Math.round(end.x * 2), Math.round(end.z * 2));
  if (!open.has(to) || !open.has(from) || to === from) return [];
  const queue = [from],
    prev = new Map([[from, from]]);
  for (const k of queue) {
    if (k === to) break;
    for (const n of [k + 1, k - 1, k + 200, k - 200])
      if (open.has(n) && !prev.has(n)) {
        prev.set(n, k);
        queue.push(n);
      }
  }
  if (!prev.has(to)) return [];
  const points: Point[] = [];
  let dir = 0;
  for (let k = to; k !== from; k = prev.get(k)!) {
    const x = Math.round(k / 200),
      d = k - prev.get(k)!;
    if (d !== dir) points.unshift({ x: x / 2, z: (k - x * 200) / 2 });
    dir = d;
  }
  return points;
}

// Catalogue dimensions come from the same prefabs used by the starter rooms.
export const catalogue = new Map(
  objects.flat().map(([key, , , w, d]) => [key, [w, d] as const]),
);
export const paints = [
  "#ffdfae",
  "#edb698",
  "#ecc46a",
  "#95b693",
  "#71aaa7",
  "#8faccd",
  "#b7a2ca",
  "#dc9396",
  "#f6f1df",
  "#536673",
];
export type Piece = [string, number, number, number];
export const floors = [
  ["Дуб", "Oak", 0xda955d, 0xe9ac72, 0xd68d54, 0xe3a469],
  ["Орех", "Walnut", 0x895337, 0x925f48, 0x76432e, 0x985d38],
  ["Ясень", "Ash", 0xe8d1ac, 0xe9dabc, 0xd7bb94, 0xe2caa5],
  ["Вишня", "Cherry", 0xb15d40, 0xcb7456, 0xa65039, 0xb76349],
  ["Песчаник", "Sandstone", 0xe3d7c3, 0xf6e7cf],
  ["Шахматы", "Checkers", 0xffebcb, 0x416060],
  ["Терракота", "Terracotta", 0xd67b57, 0xe38a60],
  ["Сланец", "Slate", 0x586471, 0x677887],
] as const;
export const defaultFloor = (id: number) => (id === 3 || id === 4 ? 4 : 0);
export type Finish = { floor?: number; paint: number; items: Piece[] };
export type Decor = Partial<Record<number, Finish>>;
export type Furnish = { type: "furnish"; room: number; finish: Finish };
export function original(id: number): Finish {
  return { paint: 0, items: objects[id].map(([k, x, z]) => [k, x, z, 0]) };
}
export function validFinish(f: Finish) {
  return (
    !!f &&
    Object.keys(f).every((k) => ["paint", "floor", "items"].includes(k)) &&
    (f.floor === undefined ||
      (Number.isInteger(f.floor) && f.floor >= 0 && f.floor < floors.length)) &&
    Number.isInteger(f.paint) &&
    f.paint >= 0 &&
    f.paint < paints.length &&
    Array.isArray(f.items) &&
    f.items.length <= 12 &&
    f.items.every(
      (i) =>
        Array.isArray(i) &&
        i.length === 4 &&
        catalogue.has(i[0]) &&
        Number.isFinite(i[1]) &&
        Number.isFinite(i[2]) &&
        [0, 1, 2, 3].includes(i[3]),
    )
  );
}
export function footprint([k, x, z, r]: Piece): [
  string,
  number,
  number,
  number,
  number,
] {
  const [w, d] = catalogue.get(k)!;
  return r % 2 ? [k, x, z, d, w] : [k, x, z, w, d];
}
export function problem(
  plan: number,
  room: number,
  finish: Finish,
  player: Point,
  decor?: Decor,
) {
  if (!validFinish(finish)) return "limit";
  if (
    finish.items.filter((i) => i[0] === "lamp").length !== (room === 1 ? 1 : 0)
  )
    return "lamp";
  const boxes = finish.items.map(footprint);
  for (const [i, [, x, z, w, d]] of boxes.entries()) {
    if (Math.abs(x) + w / 2 > 2.92 || Math.abs(z) + d / 2 > 2.92) return "edge";
    if (
      [
        ...boxes.slice(i + 1),
        ["plant", 2.35, -1.02, 0.68, 0.68] as (typeof boxes)[number],
      ].some(
        ([, a, b, s, t]) =>
          Math.abs(x - a) < (w + s) / 2 + 0.015 &&
          Math.abs(z - b) < (d + t) / 2 + 0.015,
      )
    )
      return "overlap";
  }
  const custom = { ...decor, [room]: finish };
  const center = flat(plan).find((c) => c.id === room)!;
  const open = grid(plan, custom);
  // Reserve access on all sides even if this room changes position later.
  const origin = key(center.x * 2, center.z * 2);
  const seen = new Set([origin]);
  for (const k of seen)
    for (const n of [k - 1, k + 1, k - 200, k + 200])
      if (open.has(n)) seen.add(n);
  if (
    !open.has(origin) ||
    ![5, -5, 1000, -1000].every((n) => seen.has(origin + n))
  )
    return "door";
  if (!seen.has(key(player.x * 2, player.z * 2))) return "hero";
}
