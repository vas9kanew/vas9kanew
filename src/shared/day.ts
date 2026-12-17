import { foods, type Food } from "./food.js";
import { dayMinutes } from "./life.js";

export const dayLength = dayMinutes * 1000;
export const windows = [420, 720, 1020] as const;
export const bedtime = 1320;
export type Note = {
  trade?: import("./sidejob.js").Trade;
  at: number;
  kind:
    | "wage"
    | "extra"
    | "accepted"
    | "covered"
    | "cover"
    | "cancel"
    | "leave"
    | "handoff"
    | "reserved"
    | "refused"
    | "unpaid"
    | "meal"
    | "empty"
    | "save"
    | "home"
    | "renew"
    | "dorm"
    | "shift"
    | "haul"
    | "production"
    | "repair"
    | "sleep"
    | "work"
    | "room"
    | "fund"
    | "food"
    | "rest";
  delta: number;
  food?: Food;
  road?: number;
};
export type Diary = {
  at: number;
  satiety: number;
  notes: Note[];
  lunch?: { at: number; calories: number };
};
export function fullness(d: Diary | undefined, now: number) {
  if (!d) return 70;
  const drain = (amount: number, elapsed: number) =>
    Math.max(0, amount - (40 * Math.max(0, elapsed)) / dayLength);
  const lunch = d.lunch;
  if (!lunch || now < lunch.at) return drain(d.satiety, now - d.at);
  const fed = Math.min(
    100,
    drain(d.satiety, lunch.at - d.at) + lunch.calories / 10,
  );
  return drain(fed, now - lunch.at);
}
// A single test ration covers approximately one city cycle. No simulated meal on a missed purchase.
export function record(
  d: Diary | undefined,
  n: Note,
  calories = n.food ? foods[n.food].calories : 0,
): Diary {
  const notes = d?.notes ?? [];
  if (
    d &&
    n.delta === 0 &&
    !n.food &&
    notes[0]?.kind === n.kind &&
    Math.floor(notes[0].at / dayLength) === Math.floor(n.at / dayLength)
  )
    return d;
  return {
    at: n.at,
    satiety: Math.min(100, fullness(d, n.at) + calories / 10),
    notes: [n, ...notes.slice(0, 5)],
  };
}
export function budget(cash: number, rent: number, fare: number) {
  const reserve = rent + fare;
  return { reserve, available: Math.max(0, cash - reserve) };
}
// Civil time slots, never replay missed work. A late start consumes the current slot.
export function nextWindow(now: number, last?: number) {
  const midnight = Math.floor(now / dayLength) * dayLength;
  const minute = (now - midnight) / 1000;
  const start = midnight + windows[0] * 1000;
  if (minute < windows[0]) return start;
  if (minute >= bedtime) return start + dayLength;
  const slot = windows.filter((w) => minute >= w).length - 1;
  if (last === undefined || last < midnight + windows[slot] * 1000) return now;
  return slot + 1 < windows.length
    ? midnight + windows[slot + 1] * 1000
    : start + dayLength;
}
