import type { Player } from "./layout.js";
import { housing, tariff } from "./housing.js";
import { studio } from "./houses.js";
import { hostel } from "./team.js";
import { quoteTrip } from "./travel.js";

export const dayPass = hostel * 2;
export const studioPrice = tariff(studio, false);
export const foodReserve = 9;
export const fareFor = (home: number, work: number) =>
  home === work ? 0 : 2 * quoteTrip(home, work, "bus").fare;
export const minimumCash = (home: number, work: number) =>
  studioPrice.total + foodReserve + fareFor(home, work);
export type Rental = {
  site: number;
  section: number;
  floor: number;
  until: number;
};
export type Recommendation = { type: "recommend"; road: number; room: number };
export type Outcome = "moved" | "occupied" | "budget" | "full";

export function quarters(p: Player, now: number) {
  const { bedrooms } = housing(p);
  // One equipped bedroom belongs to the hero. The companion has one stable
  // dorm number even when its owner moves to a different studio.
  const pass = p.member?.passUntil ?? 0;
  const room = bedrooms[1];
  const home = room !== undefined && !p.member?.preferDorm && pass <= now;
  return {
    room: home ? room : undefined,
    pass,
    fee: home || pass > now ? 0 : hostel,
    number: p.unit,
  };
}
