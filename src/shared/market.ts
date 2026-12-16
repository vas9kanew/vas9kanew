import { foods, isFood, type Food } from "./food.js";
import type { Player } from "./layout.js";
export type Stock = Record<Food, number>;
export const products = Object.keys(foods) as Food[];
export const prices: Stock = {
  soup: 8,
  chocolate: 10,
  latte: 9,
  seaweed: 7,
  oats: 5,
  omelette: 9,
  berries: 4,
  fish: 16,
  vegetables: 11,
  nuts: 6,
};
export const localStock = { soup: 0, chocolate: 0, latte: 0 };
export const supply: Stock = {
  ...localStock,
  seaweed: 14,
  oats: 24,
  omelette: 16,
  berries: 24,
  fish: 8,
  vegetables: 18,
  nuts: 20,
};
const starter: Stock = {
  ...localStock,
  seaweed: 1,
  oats: 2,
  omelette: 1,
  berries: 8,
  fish: 1,
  vegetables: 1,
  nuts: 1,
};
export const pantry = (p: Player): Stock => ({
  ...localStock,
  ...(p.pantry ?? starter),
});
export const wallet = (p: Player) => p.coins ?? 100;
export const cost = (items: Food[], rate = prices) =>
  items.reduce((sum, id) => sum + rate[id], 0);
export type Receipt = {
  number: number;
  road: number;
  items: Food[];
  total: number;
  at: number;
};
export type Quote = {
  limits?: Partial<Record<Food, number>>;
  rates?: Stock;
  road: number;
  day: number;
  stock: Stock;
  revision: number;
  result:
    | "limit"
    | "open"
    | "sold"
    | "funds"
    | "full"
    | "stock"
    | "expired"
    | "price";
};
export type Trade =
  | { type: "browse" }
  | { type: "buy"; items: Food[]; day: number; road: number };
export function validBasket(value: unknown): value is Food[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 8 &&
    value.every(isFood)
  );
}
