import type { Player } from "./layout.js";
import { coolerLimit, gear } from "./gear.js";
import { dayMinutes } from "./life.js";

export type Lot = {
  id: number;
  plan: number;
  floors: number;
  sections: number;
  building: boolean;
};
export const district = (site: number) => Math.ceil(site / 2);
export const roadNumber = (p: Player) =>
  p.visiting ??
  (p.lease
    ? Math.ceil(p.lease.site / 2)
    : Math.ceil((p.studioUnit ?? p.unit ?? 1) / 16));
export const plotX = (id: number) => (id === 0 ? -18 : id % 2 ? 18 : 42);
export function gate(p: Player) {
  if (!p.lease) return -18;
  const lot = p.street?.find((l) => l.id === p.lease!.site);
  return (
    plotX(p.lease.site) +
    (lot?.sections === 2 ? (p.lease.section === 1 ? -5 : 5) : 0)
  );
}
export const market = -4,
  workshop = 4;
export const onStreet = (p?: Player) => p?.hall?.floor === 0;
export const by = (p: Player, x: number) => Math.hypot(p.x - x, p.z + 4) <= 1.3;
export const today = (now: number) => Math.floor(now / (dayMinutes * 1000));
export const outdoor = [
  "outside",
  "inside",
  "sample",
  "collect",
  "deliver",
  "survey",
] as const;
export type Outdoor =
  { type: (typeof outdoor)[number] } | { type: "visit"; site: number };
export function streetAction(
  p: Player,
  c: Outdoor,
  now: number,
): Player | undefined {
  if (!p.unit || !p.hall || p.until > now) return;
  const rest = { ...p, path: undefined, until: 0 };
  if (c.type === "outside") {
    if (p.hall.floor !== 1 || Math.hypot(p.x, p.z + 1) > 1.2) return;
    return {
      ...rest,
      street: [],
      wave: undefined,
      reply: undefined,
      hall: { ...p.hall, selected: undefined, floor: 0 },
      x: gate(p),
      z: -4,
    };
  }
  if (!onStreet(p)) return;
  if (c.type === "visit") {
    if (c.site !== 0 && !p.owned?.includes(c.site)) return;
    const home = { ...rest, visiting: undefined };
    const visiting =
      c.site && district(c.site) !== roadNumber(home)
        ? district(c.site)
        : undefined;
    return {
      ...rest,
      visiting,
      x: c.site ? plotX(c.site) : gate(home),
      z: -4,
      wave: undefined,
      reply: undefined,
    };
  }
  if (c.type === "inside") {
    if (p.visiting) return;
    if (!by(p, gate(p))) return;
    return {
      ...rest,
      street: undefined,
      hall: { ...p.hall, floor: 1 },
      x: 0,
      z: -1,
      wave: undefined,
      reply: undefined,
    };
  }
  if (c.type === "survey") return rest;
  if (c.type === "collect" && by(p, workshop) && !p.parcel)
    return { ...rest, parcel: true };
  if (c.type === "deliver" && by(p, market) && p.parcel)
    return { ...rest, parcel: false, deliveries: (p.deliveries ?? 0) + 1 };
  if (c.type === "sample" && by(p, market) && p.tasted !== today(now)) {
    const g = gear(p);
    if (g.cooler.length < coolerLimit)
      return {
        ...rest,
        tasted: today(now),
        gear: { ...g, cooler: [...g.cooler, "berries"] },
      };
  }
}
export function pavement(p: Player, to: { x: number; z: number }) {
  const x = Math.round(to.x * 2) / 2,
    z = Math.round(to.z * 2) / 2;
  if (
    !Number.isFinite(x + z) ||
    x < -29 ||
    x > 53 ||
    Math.abs(z) > 5 ||
    (x === p.x && z === p.z)
  )
    return [];
  return [{ x, z }];
}
