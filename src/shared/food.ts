export const vitamins = ["A", "B", "C", "D", "E"] as const;
export type Vitamin = (typeof vitamins)[number];
export const vitaminNames = { A: "А", B: "Б", C: "С", D: "Д", E: "Е" };

export const foods = {
  seaweed: {
    ru: "Салат из водорослей",
    en: "Seaweed salad",
    vitamins: ["A", "C", "E"],
    calories: 250,
  },
  oats: {
    ru: "Овсяная каша",
    en: "Oatmeal",
    vitamins: ["B", "E"],
    calories: 550,
  },
  omelette: {
    ru: "Омлет",
    en: "Omelette",
    vitamins: ["A", "B", "D"],
    calories: 600,
  },
  berries: { ru: "Ягоды", en: "Berries", vitamins: ["C"], calories: 180 },
  fish: {
    ru: "Рыба с рисом",
    en: "Fish with rice",
    vitamins: ["B", "D"],
    calories: 850,
  },
  vegetables: {
    ru: "Овощное рагу",
    en: "Vegetable stew",
    vitamins: ["A", "C"],
    calories: 440,
  },
  nuts: { ru: "Орехи", en: "Nuts", vitamins: ["B", "E"], calories: 330 },
  soup: {
    ru: "Овощной суп",
    en: "Vegetable soup",
    vitamins: ["A", "C", "D"],
    calories: 360,
  },
  chocolate: {
    ru: "Тёмный шоколад",
    en: "Dark chocolate",
    vitamins: ["B", "E"],
    calories: 320,
  },
  latte: { ru: "Латте", en: "Latte", vitamins: ["B", "D"], calories: 180 },
} satisfies Record<
  string,
  { ru: string; en: string; vitamins: Vitamin[]; calories: number }
>;
export type Food = keyof typeof foods;
export function isFood(id: unknown): id is Food {
  return typeof id === "string" && Object.hasOwn(foods, id);
}

// Each actor has its own nutrition state. Progression can pass its modifier
// here once account levels and clone traits become available on the server.
export function vitaminNeeds(
  activity: number,
  progression = 1,
): Record<Vitamin, number> {
  return {
    A: 25 * progression,
    B: (25 + activity * 0.22) * progression,
    C: 25 * progression,
    D: 25 * progression,
    E: (25 + activity * 0.12) * progression,
  };
}
export type Nutrition = {
  nutrients: Record<Vitamin, number>;
  activity: number;
  recent: Food[];
};
export const initialNutrition = (): Nutrition => ({
  nutrients: { A: 36, B: 36, C: 36, D: 36, E: 36 },
  activity: 0,
  recent: [],
});
export function missingVitamins(n: Nutrition) {
  const needs = vitaminNeeds(n.activity);
  return vitamins.filter((v) => n.nutrients[v] < needs[v]);
}
export function meal(n: Nutrition, id: Food) {
  const dish = foods[id];
  const nutrients = { ...n.nutrients };
  const recent = [...n.recent.slice(-3), id];
  for (const v of dish.vitamins)
    nutrients[v] = Math.min(100, nutrients[v] + 42);
  const nutrition = { ...n, nutrients, recent };
  return {
    nutrition,
    calories: Math.round(
      dish.calories * (1 - 0.09 * missingVitamins(nutrition).length),
    ),
  };
}
export const comfort = { satiety: 85, energy: 80 };
export function mood(
  n: Nutrition,
  hunger: number,
  energy: number,
  clothing = 0,
) {
  const deficit = missingVitamins(n);
  const repeats = n.recent.length >= 3 && new Set(n.recent).size === 1;
  return {
    deficit,
    repeats,
    value: Math.min(
      100,
      Math.max(
        0,
        Math.round(
          100 +
            clothing -
            deficit.length * 12 -
            (Math.max(0, comfort.satiety - (100 - hunger)) * 18) /
              comfort.satiety -
            (Math.max(0, comfort.energy - energy) * 12) / comfort.energy -
            (repeats ? 12 : 0),
        ),
      ),
    ),
  };
}
