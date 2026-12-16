import { initialNutrition, vitamins, type Nutrition } from "./food.js";
export type BedPose = { x: number; z: number; angle: number };

import { habit, rankPercent, type Growth } from "./growth.js";
export type Life = {
  growth?: Growth;
  nutrition?: Nutrition;
  bed?: BedPose;
  at: number;
  hunger: number;
  calories?: number;
  capacityBonus?: number;
  energy: number;
  health: number;
  sleepUntil: number;
  ate: boolean;
  slept: boolean;
};

export const sleepDuration = 8000;
const minute = 1000; // One real second per game minute.
export const dayMinutes = 24 * 60;
export const dailyCalories = 4000;
export const caloriesPerDay = (life: Life) =>
  Math.round(
    dailyCalories * (1 - ((life.growth?.food ?? 0) * rankPercent) / 100),
  );
export const dayOf = (now: number) => Math.floor(now / (dayMinutes * minute));
export function capacity(life: Life) {
  return 10000 + Math.max(0, life.capacityBonus ?? 0);
}
export function reserve(life: Life, amount: number) {
  const limit = capacity(life);
  const calories = Math.max(0, Math.min(limit, amount));
  return { calories, hunger: 100 - (100 * calories) / limit };
}
export function gameTime(now: number) {
  const minutes = Math.floor(now / minute) % dayMinutes;
  const hour = Math.floor(minutes / 60);
  return {
    hour,
    minute: minutes % 60,
    phase: hour < 6 || hour >= 22 ? 3 : hour < 10 ? 0 : hour < 18 ? 1 : 2,
  };
}

const bound = (n: number) => Math.max(0, Math.min(100, n));
export function lifeAt(
  saved: Life | undefined,
  now: number,
): Life & { nutrition: Nutrition; calories: number } {
  const life: Life = saved ?? {
    at: now,
    hunger: 45,
    energy: 65,
    health: 100,
    sleepUntil: 0,
    ate: false,
    slept: false,
  };
  const at = Math.max(life.at, now);
  const elapsed = (at - life.at) / minute;
  const resting =
    Math.max(0, Math.min(at, life.sleepUntil) - life.at) / sleepDuration;
  const previous = life.nutrition ?? initialNutrition();
  const nutrition = {
    ...previous,
    nutrients: { ...previous.nutrients },
    activity: Math.max(0, previous.activity - elapsed * 0.08),
  };
  for (const v of vitamins)
    nutrition.nutrients[v] = Math.max(
      0,
      previous.nutrients[v] - elapsed * 0.05,
    );
  // Old saves contain only the percentage of hunger.
  const startingCalories =
    life.calories ?? (capacity(life) * (100 - life.hunger)) / 100;
  const burn = caloriesPerDay(life) / dayMinutes;
  const remaining = reserve(life, startingCalories - elapsed * burn);
  const energy = bound(
    bound(life.energy + resting * 65) -
      (elapsed - (resting * sleepDuration) / minute) *
        0.09 *
        (1 - ((life.growth?.energy ?? 0) * rankPercent) / 100),
  );
  // Integrate only the time spent above the hunger threshold.
  const hungryMinutes = Math.max(
    0,
    elapsed - Math.max(0, (startingCalories - capacity(life) * 0.15) / burn),
  );
  return {
    ...life,
    ...(life.at < life.sleepUntil && at >= life.sleepUntil
      ? { growth: habit(life.growth, dayOf(life.sleepUntil), "rest") }
      : {}),
    nutrition,
    at,
    ...remaining,
    energy,
    health: Math.max(25, life.health - hungryMinutes * 0.08),
    slept: life.slept || (life.sleepUntil > 0 && at >= life.sleepUntil),
  };
}
