import type { Shift } from "./work.js";
export type ExitMode = "cancel" | "leave" | "handoff";
export type Release = {
  type: "release";
  id: number;
  clone: boolean;
  mode: ExitMode;
};
export function validRelease(c: Release) {
  return (
    Object.keys(c).length === 5 &&
    Number.isSafeInteger(c.id) &&
    c.id > 0 &&
    typeof c.clone === "boolean" &&
    ["leave", "cancel", "handoff"].includes(c.mode)
  );
}
export type Standing = { trust: number; recent: string; recovery: number };
export type RecordBook = {
  partial?: number;
  employers?: Record<number, Standing>;
  exit?: {
    id: number;
    at: number;
    road: number;
    mode: ExitMode;
    pay: number;
    penalty: number;
    change: number;
    room?: number;
    balance: number;
  };
};
export const standing = (
  book: RecordBook | undefined,
  road: number,
): Standing => book?.employers?.[road] ?? { trust: 0, recent: "", recovery: 0 };
export function reviewShift(
  book: RecordBook | undefined,
  road: number,
  change: number,
) {
  const old = standing(book, road);
  const recent = (
    old.recent + (change < 0 ? "-" : change > 0 ? "+" : "=")
  ).slice(-5);
  const recovery = old.recovery
    ? change > 0
      ? old.recovery - 1
      : 2
    : recent.split("-").length >= 3
      ? 2
      : 0;
  return {
    ...book,
    employers: {
      ...book?.employers,
      [road]: {
        trust: old.trust + change,
        recent: old.recovery && !recovery ? "++" : recent,
        recovery,
      },
    },
  };
}
// Integer currency. Preserve a final coin for the worker who closes the shift.
export function quoteExit(s: Shift, now: number) {
  const duration = s.ends - s.started;
  const worked = Math.min(duration, Math.max(0, now - s.started));
  const earned =
    worked === duration
      ? s.wage
      : Math.min(s.wage - 1, Math.floor((s.wage * worked) / duration));
  const remaining = s.wage - earned;
  const penalty = Math.round(Math.min(earned, remaining) / 5);
  const change =
    now < s.started
      ? 0
      : now >= s.ends
        ? 1
        : (s.ends - now) * 8 < duration
          ? -1
          : -2;
  return {
    earned,
    remaining,
    penalty,
    change,
    pay: earned - penalty,
    progress: worked / duration,
  };
}
export type Relief = {
  id: number;
  wage: number;
  end: number;
  resume: number;
  action: "start" | "purchase" | "supper";
};
