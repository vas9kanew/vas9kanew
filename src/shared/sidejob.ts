import type { Goods } from "./freight.js";
import type { Role } from "./work.js";
export type Trade = Role | "repair" | Goods;
export type Assignment = {
  trade: Trade;
  id: number;
  wage: number;
  end: number;
  resume: number;
  action: "start" | "purchase" | "supper";
};
export const sidePolicy = {
  grace: 60000,
  reserveShifts: 8,
  minSatiety: 30,
  lowStock: 2,
};
