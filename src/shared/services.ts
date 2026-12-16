import type { Player } from "./layout.js";
import { homeRoad } from "./travel.js";
import { roadNumber } from "./street.js";
export type ServiceCommand =
  { type: "services" } | { type: "repair"; id: number; clone: boolean };
export type Ticket = {
  id: number;
  site: number | null;
  road: number;
  wage: number;
};
export type Repair = Ticket & { start: number; end: number; clone: boolean };
export type ServiceBoard = {
  road: number;
  available: number;
  fund: number;
  active: number;
  reserved: number;
  jobs: Ticket[];
  last?: Ticket | null;
  error?: boolean;
};
export const tasks = [
  {
    ru: "Заменить лампу",
    en: "Replace a light",
    detail: ["Освещение у входа", "Entrance lighting"],
  },
  {
    ru: "Устранить течь",
    en: "Fix a leak",
    detail: ["Водопровод дома", "Water supply"],
  },
  {
    ru: "Починить доводчик",
    en: "Fix the door closer",
    detail: ["Входная дверь", "Entry door"],
  },
] as const;
export const taskFor = (id: number) => tasks[(id - 1) % tasks.length];
export const secondsFor = (wage: number) => 4 + wage * 2;
export function canDelegate(p: Player, now: number, auto = false) {
  const m = p.member;
  return (
    !!m?.trainedAt &&
    m.trainedAt <= now &&
    !m.duty &&
    !!m.auto === auto &&
    !p.haul?.clone &&
    !p.production?.clone &&
    !p.repair &&
    (auto || homeRoad(p) === roadNumber(p))
  );
}
