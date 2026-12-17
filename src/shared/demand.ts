import {
  foods,
  initialNutrition,
  meal,
  missingVitamins,
  vitamins,
  type Nutrition,
  type Food,
  type Vitamin,
} from "./food.js";
import { prices, products, supply, type Stock } from "./market.js";
import { types } from "./freight.js";
import { recipes } from "./production.js";
import { budget as spending } from "./day.js";
import { hostel } from "./team.js";

export const specialty = (road: number) => recipes[types[(road - 1) % 3]].food;
export const offered = (road: number, id: Food) =>
  supply[id] > 0 || specialty(road) === id;
export type Line = {
  sold: number;
  income: number;
  missed: number;
  cost: number;
};
export type Daily = {
  day: number;
  items: Partial<Record<Food, Line>>;
  residents: number;
  clones: number;
  players: number;
};
export type Ledger = Daily & { previous?: Daily };
export type Retail = {
  local?: {
    goods: import("./freight.js").Goods;
    raw: number;
    repairs: number;
    fund: number;
    staffed: boolean;
    running: boolean;
  };
  road: number;
  stock: Stock;
  rates: Stock;
  ledger: Ledger;
};
export type Decision = {
  budget: number;
  wanted?: Food;
  price: number;
  needs: Vitamin[];
  nutrition: Nutrition;
  calories: number;
  meal?: Food;
  choiceDay: number;
};
export const emptyDay = (day: number): Daily => ({
  day,
  items: {},
  residents: 0,
  clones: 0,
  players: 0,
});
export function currentDay(data: Ledger | null, day: number): Ledger {
  if (data?.day === day) return data;
  if (data?.day === day - 1) {
    const { previous, ...last } = data;
    return { ...emptyDay(day), previous: last };
  }
  return emptyDay(day);
}
const target: Stock = {
  ...supply,
  soup: recipes.salt.qty,
  chocolate: recipes.cocoa.qty,
  latte: recipes.coffee.qty,
};
export function condition(id: Food, n: number) {
  return n === 0
    ? "empty"
    : n <= target[id] / 3
      ? "low"
      : n >= target[id] * 1.25
        ? "extra"
        : "normal";
}
export function rates(stock: Stock, day: Daily): Stock {
  const out = { ...prices };
  for (const id of products) {
    const line = day.items[id],
      state = condition(id, stock[id]);
    const pressure = (line?.sold ?? 0) + (line?.missed ?? 0);
    const step = Math.max(1, Math.round(prices[id] * 0.15));
    if (state === "extra") out[id] -= step;
    else if ((state === "low" || state === "empty") && pressure >= 2)
      out[id] += step;
  }
  return out;
}
// Keep rent aside. Nutrient stores persist across shopping days.
export function chooseMeal(
  i: number,
  cash: number,
  day: number,
  stock: Stock,
  rate: Stock,
  road: number,
  last?: Decision,
  reserve = hostel,
  hungry = false,
): Decision {
  const nutrition: Nutrition = last
    ? { ...last.nutrition, nutrients: { ...last.nutrition.nutrients } }
    : initialNutrition();
  const elapsed = last ? Math.min(5, Math.max(0, day - last.choiceDay)) : 1;
  const priority = vitamins[[0, 1, 2, 4, 3, 2, 4, 1][i]];
  for (const v of vitamins)
    nutrition.nutrients[v] = Math.max(
      0,
      nutrition.nutrients[v] - elapsed * (priority === v ? 19 : 10),
    );
  const needs = missingVitamins(nutrition);
  const budget = Math.max(
    0,
    Math.min(
      spending(cash, reserve, 0).available,
      9 + Math.floor(Math.max(0, cash - 15) / 3),
    ),
  );
  const calories = [550, 650, 440, 330, 600, 360, 320, 180][i];
  const favorite: Food[] = [
    "omelette",
    "oats",
    "vegetables",
    "nuts",
    "soup",
    "soup",
    "chocolate",
    "latte",
  ];
  const score = (id: Food) => {
    const f = foods[id];
    return (
      needs.filter((v) => (f.vitamins as Vitamin[]).includes(v)).length * 6 +
      (favorite[i] === id ? 4 : 0) -
      (hungry ? Math.max(0, 400 - f.calories) / 35 : 0) -
      Math.abs((hungry ? 650 : calories) - f.calories) / 130 -
      rate[id] * 0.38 -
      (nutrition.recent.includes(id) ? 5 : 0)
    );
  };
  const ranked = products
    .filter((id) => offered(road, id) && rate[id] <= budget)
    .sort((a, b) => score(b) - score(a));
  const food = ranked.find((id) => stock[id] > 0);
  const eaten = food ? meal(nutrition, food) : null;
  return {
    choiceDay: day,
    budget,
    wanted: ranked[0],
    price: food ? rate[food] : 0,
    meal: food,
    needs,
    nutrition: eaten?.nutrition ?? nutrition,
    calories: eaten?.calories ?? 0,
  };
}
