import { isRole, roles, type Role } from "./work.js";
import { modes, type Mode } from "./travel.js";
import type { Meal } from "./kitchen.js";
export type ExchangeCommand =
  | { type: "exchange" }
  | { type: "commute"; road: number; mode: Mode; job: Role | number };
export function validCommute(c: Extract<ExchangeCommand, { type: "commute" }>) {
  return (
    Number.isSafeInteger(c.road) &&
    c.road > 0 &&
    modes.includes(c.mode) &&
    (isRole(c.job) ||
      (Number.isInteger(c.job) && c.job > 0 && c.job <= 2147483647))
  );
}
export type Booking = { role: Role; start: number; end: number };
export type DistrictJobs = {
  road: number;
  fund: number;
  bookings: Booking[];
  offers: { ticket: number; meal: Meal }[];
};
export type Exchange = {
  districts: DistrictJobs[];
  at: number;
  error?: "trust" | "busy" | "skill" | "fund" | "changed" | "route";
};
export function openings(bookings: Booking[], role: Role, at: number) {
  const active = bookings.filter(
    (b) =>
      b.role === role &&
      b.end > at &&
      b.start < at + roles[role].seconds * 1000,
  );
  // Concurrent peak inside the requested interval, including future reservations.
  const peak = active.reduce((max, b) => {
    const t = Math.max(at, b.start);
    return Math.max(
      max,
      active.filter((other) => other.start <= t && other.end > t).length,
    );
  }, 0);
  return Math.max(0, roles[role].slots - peak);
}
