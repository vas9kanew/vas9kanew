import type { Player } from "./layout.js";
import type { Look } from "./gear.js";

export const residents: { name: string[]; look: Look }[] = [
  {
    name: ["Саша", "Alex"],
    look: { face: 0, hair: 0, skin: 0, top: 0, bottom: 0, hat: 0 },
  },
  {
    name: ["Мира", "Mira"],
    look: { face: 1, hair: 3, skin: 1, top: 1, bottom: 1, hat: 0 },
  },
  {
    name: ["Лев", "Leo"],
    look: { face: 2, hair: 2, skin: 2, top: 2, bottom: 0, hat: 0 },
  },
];
export const jobs = [
  [
    "walk",
    "Первые шаги",
    "First steps",
    "Нажми на свободный пол. Потяни экран, чтобы повернуть камеру.",
    "Tap an empty patch of floor. Drag to orbit the camera.",
  ],
  [
    "eat",
    "Первый обед",
    "First meal",
    "Нажми на холодильник на кухне. Открой его и выбери блюдо.",
    "Tap the kitchen fridge. Open it and choose a meal.",
  ],
  [
    "provision",
    "С собой",
    "To go",
    "В холодильнике выбери «С собой» и нажми на блюдо.",
    "In the fridge, select Take away and pick a meal.",
  ],
  [
    "snack",
    "Перекус",
    "Snack break",
    "Открой «Рюкзак» → «Мини-холодильник» и съешь порцию.",
    "Open Backpack → Cooler and eat a serving.",
  ],
  [
    "dress",
    "Новый образ",
    "New look",
    "Подойди к комоду в спальне. Выбери «Переодеться», измени образ и нажми «Надеть».",
    "At the bedroom dresser, choose Change outfit, change your look and apply it.",
  ],
  [
    "sleep",
    "Сладких снов",
    "Sweet dreams",
    "Подойди к кровати, нажми «Лечь спать» и дождись пробуждения.",
    "Walk to bed, choose Sleep and wait until you wake up.",
  ],
] as const;
export type Job = (typeof jobs)[number][0];
export function progress(p: Player) {
  const done = new Set(p.completed ?? []);
  if (p.life?.ate) done.add("eat");
  if (p.life?.slept) done.add("sleep");
  return done;
}
export type Profile = { slot: number; look: Look; count: number; plan: number };
export type LobbyData = {
  scope: string;
  account: string | null;
  profiles: Profile[];
};
