import type { Goods } from "./freight.js";
export const plants = {
  salt: ["Городская кухня", "City kitchen"],
  cocoa: ["Кондитерская", "Confectionery"],
  coffee: ["Обжарочная", "Coffee roastery"],
};
export type Job = {
  id: number;
  hub: number;
  road: number;
  goods: Goods;
  qty: number;
  fee: number;
  seconds: number;
};
export type Run = Job & { clone: boolean; start: number; end: number };
export type RouteBoard = { jobs: Job[]; received: Record<Goods, number> };
export function route(hub: number, goods: Goods, qty: number) {
  const distance = { salt: 2, cocoa: 1, coffee: 0 }[goods];
  return {
    road: hub - distance,
    fee: 4 + distance * 2 + qty * 2,
    seconds: 16 + distance * 6 + qty * 4,
  };
}
