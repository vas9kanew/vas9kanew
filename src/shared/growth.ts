import type { Food } from "./food.js";
import type { Player } from "./layout.js";
import { progress } from "./intro.js";

export const milestones = [0, 50, 125, 225, 350];
export const rankLimit = 3,
  rankPercent = 5,
  habitXP = 5,
  shiftXP = 20,
  lessonXP = 10;
export type Talent = "energy" | "food";
export type Growth = {
  energy?: number;
  food?: number;
  earned?: number;
  today?: { day: number; dishes: Food[]; style?: boolean; rest?: boolean };
};
export type Train = { type: "train"; talent: Talent | "reset" };
export function profile(player: Player) {
  const g = player.life?.growth ?? {};
  const xp =
    progress(player).size * lessonXP +
    (player.career?.experience ?? 0) * shiftXP +
    (g.earned ?? 0);
  const level = milestones.filter((n) => xp >= n).length;
  const spent = (g.energy ?? 0) + (g.food ?? 0);
  return { xp, level, next: milestones[level], spent, free: level - 1 - spent };
}
export function train(
  player: Player,
  talent: Train["talent"],
): Growth | undefined {
  const { free, spent } = profile(player);
  const g = player.life?.growth ?? {};
  if (talent === "reset")
    return spent ? { ...g, energy: 0, food: 0 } : undefined;
  if (talent !== "food" && talent !== "energy") return;
  const rank = g[talent] ?? 0;
  if (free > 0 && rank < rankLimit) return { ...g, [talent]: rank + 1 };
}
// Only keep the two distinct dishes needed for today's goal.
export function habit(
  g: Growth = {},
  day: number,
  action: Food | "style" | "rest",
): Growth {
  const today: NonNullable<Growth["today"]> =
    g.today?.day === day ? { ...g.today } : { day, dishes: [] };
  if (g.today && g.today.day > day) return g;
  if (action === "style" || action === "rest") {
    if (today[action]) return g;
    today[action] = true;
  } else {
    if (today.dishes.includes(action) || today.dishes.length >= 2) return g;
    today.dishes = [...today.dishes, action];
    if (today.dishes.length < 2) return { ...g, today };
  }
  return { ...g, today, earned: (g.earned ?? 0) + habitXP };
}
