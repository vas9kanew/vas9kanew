import { roles } from "./work.js";
export const menu = {
  vegetables: { quantity: 4, materials: 12, revenue: 36 },
  fish: { quantity: 3, materials: 16, revenue: 40 },
};
export type Meal = keyof typeof menu;
export const meals = Object.keys(menu) as Meal[];
export const investment = 30,
  dailyLimit = 2;
export const packing = roles.pack;
export const actions = [
  "view",
  "fund",
  "withdraw",
  "cancel",
  "deliver",
  "join",
  "cook",
  "hire",
] as const;
export type Kitchen = {
  type: "kitchen";
  action: (typeof actions)[number];
  value: number;
};
export function validKitchen(c: Kitchen) {
  return (
    actions.includes(c.action) &&
    Number.isSafeInteger(c.value) &&
    (c.action === "join"
      ? c.value > 0 && c.value <= 2147483647
      : c.action === "cook" || c.action === "hire"
        ? c.value >= 0 && c.value < meals.length
        : c.value === 0)
  );
}
export type Batch = {
  meal: Meal;
  ends: number;
  quantity: number;
  revenue: number;
  cost: number;
};
export type Company = {
  cash: number;
  completed: number;
  profit: number;
  batch: Batch | null;
  offer: Meal | null;
};
export type Counter = {
  road: number;
  day: number;
  company?: Company;
  left: Record<Meal, number>;
  fund: number;
  offers: { id: number; meal: Meal }[];
  notice?: "changed" | "delivered" | "withdrawn" | "funded";
};
