import { mixed, detached, studio } from "./houses.js";
import { flat } from "./flat.js";
import type { Player } from "./layout.js";
import type { Look } from "./gear.js";

import { responder } from "./residents.js";
import { onStreet, pavement, roadNumber } from "./street.js";
export const levels = [1, 2, 3, 4];

export const available = (p: Player) =>
  Array.from({ length: p.lease?.floors ?? 4 }, (_, i) => i + 1);
export function address(unit: number) {
  const index = unit - 1;
  return {
    block: 1 + Math.floor(index / 16),
    floor: 1 + Math.floor((index % 16) / 4),
    door: index % 4,
  };
}
export const numberOf = (floor: number, door: number) => floor * 100 + door + 1;
export function doorstep(plan: number) {
  const cells = flat(plan);
  const c = cells.reduce((a, b) => (a.z >= b.z ? a : b));
  return { x: c.x, z: c.z + 2.5 };
}
export type HallAction =
  | { type: "exit" }
  | { type: "selectFloor"; floor: number }
  | { type: "lift"; floor: number }
  | { type: "enter"; door: number }
  | { type: "wave" };
export type Neighbor = {
  companion?: import("./team.js").CommutePose;
  id: number;
  name: string;
  x: number;
  z: number;
  look: Look;
  wave: number;
  working?: import("./work.js").WorkPose;
  reply?: number;
};
export const near = (p: Player, x: number, z = -1.25) =>
  Math.hypot(p.x - x, p.z - z) <= 1;
export function transit(
  p: Player,
  c: HallAction,
  now: number,
): Player | undefined {
  if (now < p.until || !p.unit) return;
  const home = residence(p);
  const doors = doorPositions(p.plan);
  const stationary = { ...p, path: undefined, until: 0 };
  if (c.type === "exit") {
    const dest = doorstep(p.plan ?? 0);
    if (p.upstairs || p.hall || !near(p, dest.x, dest.z)) return;
    return {
      ...stationary,
      hall: { floor: home.floor, x: p.x, z: p.z },
      x: doors[home.door],
      z: -1,
    };
  }
  if (!p.hall) return;
  if (onStreet(p) ? c.type !== "wave" : detached(p.plan) && c.type !== "enter")
    return;
  if (c.type === "wave") {
    if ((p.wave ?? 0) + 3000 > now) return;
    return {
      ...stationary,
      wave: now,
      reply: onStreet(p) ? responder(roadNumber(p), now, p) : undefined,
    };
  }
  if (c.type === "lift" || c.type === "selectFloor") {
    if (
      !near(p, 0) ||
      !available(p).includes(c.floor) ||
      p.hall.floor === c.floor
    )
      return;
    if (c.type === "selectFloor")
      return { ...stationary, hall: { ...p.hall, selected: c.floor } };
    return {
      ...stationary,
      until: now + rideMs,
      x: 0,
      z: -1,
      hall: { ...p.hall, selected: undefined, floor: c.floor },
      wave: undefined,
    };
  }
  if (
    home.floor !== p.hall.floor ||
    home.door !== c.door ||
    !near(p, doors[c.door])
  )
    return;
  return {
    ...stationary,
    x: p.hall.x,
    z: p.hall.z,
    hall: undefined,
    wave: undefined,
  };
}
export function hallRoute(p: Player, to: { x: number; z: number }) {
  if (onStreet(p)) return pavement(p, to);
  if (Math.abs(to.x) > radius(p.plan) - 0.5 || Math.abs(to.z) > 1.5) return [];
  const x = Math.round(to.x * 2) / 2,
    z = Math.round(to.z * 2) / 2;
  return x === p.x && z === p.z ? [] : [{ x, z }];
}

export const rideMs = 3400;
export function atDoor(p: Player) {
  const point = doorstep(p.plan ?? 0);
  return !p.hall && near(p, point.x, point.z);
}
export function ahead(p?: Player) {
  if (!p?.unit || onStreet(p) || detached(p.plan)) return;
  if (!p.hall) return residence(p).floor;
  if (near(p, 0))
    return (
      p.hall.selected ??
      (p.hall.floor === available(p).length
        ? available(p).length - 1
        : p.hall.floor + 1)
    );
}

/** Match the apartment south edge with the north edge of the landing. */
export function joinPoint(plan: number, unit: number, lease?: Player["lease"]) {
  const entry = doorstep(plan);
  return {
    x: entry.x - doorPositions(plan)[residence({ plan, unit, lease }).door],
    z: entry.z + 0.5 + 2.625,
  };
}

export function residence(
  p: Pick<Player, "unit" | "plan" | "lease" | "studioUnit">,
) {
  if (p.lease)
    return { block: p.lease.site, door: p.lease.door, floor: p.lease.floor };
  return detached(p.plan)
    ? { block: p.unit!, door: 0, floor: 1 }
    : address(p.studioUnit ?? p.unit!);
}
export function radius(plan = studio) {
  if (mixed(plan)) return 32;
  if (detached(plan)) return 6;
  return 2 * (Math.max(...flat(plan).map((c) => c.x)) + 6) + 3;
}
export function doorPositions(plan = studio) {
  if (mixed(plan)) return [-16.5, -10.5, 4.5, 22.5];
  if (detached(plan)) return [0];

  const width = (radius(plan) - 3) / 2;
  return [
    -1.5 * width - 1.5,
    -0.5 * width - 1.5,
    0.5 * width + 1.5,
    1.5 * width + 1.5,
  ];
}
export const area = (plan: number) =>
  flat(plan).reduce((m, c) => m + 36 + 3 * (c.left + c.right), 0);
