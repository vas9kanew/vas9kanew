import {
  initialNutrition,
  vitamins,
  missingVitamins,
  type Nutrition,
} from "./food.js";
export type BedPose = { x: number; z: number; angle: number };

export type Life = {
  nutrition?: Nutrition;
  bed?: BedPose;
  at: number;
  hunger: number;
  energy: number;
  health: number;
  sleepUntil: number;
  ate: boolean;
  slept: boolean;
};

export const sleepDuration = 8000;
const minute = 1000; // One real second per game minute.
export function gameTime(now: number) {
  const minutes = Math.floor(now / minute) % 1440;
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
): Life & { nutrition: Nutrition } {
  const life = saved ?? {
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
  const hunger = bound(life.hunger + elapsed * 0.12);
  const energy = bound(
    bound(life.energy + resting * 65) -
      (elapsed - (resting * sleepDuration) / minute) * 0.09,
  );
  // Integrate only the time spent above the hunger threshold.
  const hungryMinutes = Math.max(
    0,
    elapsed - Math.max(0, (85 - life.hunger) / 0.12),
  );
  return {
    ...life,
    nutrition,
    at,
    hunger,
    energy,
    health: Math.max(25, life.health - hungryMinutes * 0.08),
    slept: life.slept || (life.sleepUntil > 0 && at >= life.sleepUntil),
  };
}
