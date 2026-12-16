import type { Goods } from "./freight.js";
export const recipes = {
  salt: {
    machine: ["Варочный котёл", "Soup kettle"],
    food: "soup",
    qty: 5,
    wage: 14,
    seconds: 22,
  },
  cocoa: {
    machine: ["Темперирующая машина", "Chocolate temperer"],
    food: "chocolate",
    qty: 4,
    wage: 17,
    seconds: 28,
  },
  coffee: {
    machine: ["Кофейная станция", "Coffee station"],
    food: "latte",
    qty: 6,
    wage: 19,
    seconds: 34,
  },
} as const;
export type Production = {
  id: number;
  road: number;
  goods: Goods;
  clone: boolean;
  start: number;
  end: number;
  qty: number;
  wage: number;
  food: (typeof recipes)[Goods]["food"];
};
export type Plant = {
  goods: Goods;
  road: number;
  raw: number;
  stock: number;
  request?: number;
  inbound: number;
  pending: number;
  end?: number;
  fund: number;
  price: number;
};
