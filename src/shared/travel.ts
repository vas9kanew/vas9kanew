import type { Player } from "./layout.js";
import { by, onStreet, roadNumber } from "./street.js";
import { wallet } from "./market.js";

export const stop = -12,
  parking = 10,
  carPrice = 65;
export const modes = ["walk", "bus", "car"] as const;
export type Mode = (typeof modes)[number];
export type Travel =
  { type: "travel"; road: number; mode: Mode } | { type: "buyCar" };
export type Trip = {
  from: number;
  to: number;
  start: number;
  end: number;
  mode: Mode;
  fare: number;
};
export const homeRoad = (p: Player) =>
  roadNumber({ ...p, visiting: undefined });
export const districtName = (road: number, ru: boolean) =>
  (ru
    ? ["Липовая", "Сосновый парк", "Причал"]
    : ["Linden", "Pine Park", "The Quay"])[(road - 1) % 3];
export function line(p: Player) {
  const base = 3 * Math.floor((roadNumber(p) - 1) / 3) + 1;
  return [
    ...new Set([
      base,
      base + 1,
      base + 2,
      homeRoad(p),
      ...(p.car ? [p.car] : []),
    ]),
  ];
}
export function quoteTrip(from: number, to: number, mode: Mode) {
  const hops = Math.min(3, Math.abs(to - from));
  return {
    seconds: hops * { walk: 14, bus: 7, car: 4 }[mode],
    fare: hops * { walk: 0, bus: 2, car: 1 }[mode],
  };
}
export function travel(p: Player, c: Travel, now: number): Player | undefined {
  if (!p.unit || !onStreet(p) || p.until > now || p.shift) return;
  const from = roadNumber(p);
  if (c.type === "buyCar") {
    if (p.car || !by(p, parking) || wallet(p) < carPrice) return;
    return { ...p, car: from, coins: wallet(p) - carPrice };
  }
  const { mode, road: to } = c;
  if (!modes.includes(mode) || from === to || !line(p).includes(to)) return;
  if (mode === "bus" && !by(p, stop)) return;
  if (mode === "car" && (p.car !== from || !by(p, parking))) return;
  const { seconds, fare } = quoteTrip(from, to, mode);
  if (wallet(p) < fare) return;
  const end = now + seconds * 1000;
  return {
    ...p,
    coins: wallet(p) - fare,
    trip: { from, to, mode, start: now, end, fare },
    visiting: to === homeRoad(p) ? undefined : to,
    car: mode === "car" ? to : p.car,
    until: end,
    path: undefined,
    x: mode === "bus" ? stop : mode === "car" ? parking : 0,
    z: -4,
    street: [],
    wave: undefined,
    reply: undefined,
  };
}
