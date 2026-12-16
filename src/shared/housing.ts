import type { Player } from "./layout.js";
import { flat, original, starterFinish } from "./flat.js";
import { isStudio, studio } from "./houses.js";
import { dayMinutes } from "./life.js";

export const term = dayMinutes * 1000;
export type Listing = { id: number; plan: number; free: number; city: boolean };
export type Payment = {
  site: number;
  rent: number;
  utilities: number;
  until: number;
  id: number;
};

export function tariff(plan: number, owner: boolean) {
  const rooms = flat(plan).length;
  const utilities = rooms === 1 ? 2 : rooms === 4 ? 4 : 6;
  const rent = owner ? 0 : utilities * 3;
  return { utilities, rent, total: utilities + rent };
}
export function housing(p: Player) {
  const plan = p.plan ?? studio;
  const cells = flat(plan);
  const solo = isStudio(plan);
  const items = cells.flatMap(
    (c) => (p.decor?.[c.id] ?? (solo ? starterFinish : original(c.id))).items,
  );
  const bedrooms = cells
    .filter(
      (c) =>
        (solo || c.id === 1 || c.id === 2) &&
        (p.decor?.[c.id] ?? (solo ? starterFinish : original(c.id))).items.some(
          (i) => i[0] === "bed",
        ),
    )
    .map((c) => c.id)
    .sort();
  const beds = bedrooms.length;
  const comforts = [
    beds > 0,
    ...["fridge", "chest", "lamp"].map((k) => items.some((i) => i[0] === k)),
  ];
  const mine = !!p.lease && !!p.owned?.includes(p.lease.site);
  const bill =
    p.lease || p.studioPaid
      ? tariff(plan, mine)
      : { utilities: 0, rent: 0, total: 0 };
  return {
    mine,
    bill,
    beds,
    bedrooms,
    comforts,
    score: comforts.filter(Boolean).length * 25,
  };
}
import { by, district, onStreet, plotX, roadNumber } from "./street.js";
export function atSite(p: Player, id: number) {
  return onStreet(p) && roadNumber(p) === district(id) && by(p, plotX(id));
}
