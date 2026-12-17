import { validName } from "./intro.js";
import { isFood, type Food } from "./food.js";
import type { Look } from "./gear.js";
import type { Shift } from "./work.js";
export const candidates: Look[] = [
  { face: 2, skin: 1, hair: 1, top: 4, bottom: 0, hat: 0 },
  { face: 0, skin: 2, hair: 3, top: 1, bottom: 1, hat: 1 },
  { face: 1, skin: 0, hair: 2, top: 2, bottom: 2, hat: 2 },
];
export const tuitionTime = 10000,
  hostel = 3,
  commute = 7000,
  rest = 8000,
  lunch = 3000;
export const jobs = ["pack", "till", "vegetables", "fish"] as const;
export type Job = (typeof jobs)[number];
export type TeamCommand = { type: "team" } & (
  | { action: "invite"; name: string; look: number }
  | { action: "lodge"; choice: "pass" | "dorm" | "home" }
  | { action: "rhythm"; enabled: boolean }
  | { action: "automatic"; enabled: boolean }
  | { action: "train" | "collect" }
  | { action: "assign"; job: Job; food: Food; delay: number; rent: boolean }
);
export function validTeam(c: TeamCommand, fields: number) {
  switch (c.action) {
    case "invite":
      return (
        fields === 5 &&
        validName(c.name) &&
        Number.isInteger(c.look) &&
        c.look >= 0 &&
        c.look < candidates.length
      );
    case "lodge":
      return fields === 4 && ["pass", "dorm", "home"].includes(c.choice);
    case "rhythm":
    case "automatic":
      return fields === 4 && typeof c.enabled === "boolean";
    case "train":
    case "collect":
      return fields === 3;
    case "assign":
      return (
        fields === 7 &&
        jobs.includes(c.job) &&
        isFood(c.food) &&
        [0, 30].includes(c.delay) &&
        typeof c.rent === "boolean"
      );
    default:
      return false;
  }
}
export type Duty = {
  shift: Shift;
  walk?: number;
  job: Job;
  food: Food;
  fee: number;
  room?: number;
  gate: number;
};
export type Member = {
  retailRecord?: import("./relief.js").RecordBook;
  diary?: import("./day.js").Diary;
  rhythm?: boolean;
  lastStart?: number;
  passUntil?: number;
  preferDorm?: boolean;
  name: string;
  look: number;
  auto?: {
    next: number;
    reason?:
      | "window"
      | "sleep"
      | "room"
      | "work"
      | "food"
      | "fund"
      | "training"
      | "rest";
  };
  daily?: { day: number; count: number };
  spent?: number;
  trainedAt?: number;
  experience: number;
  earned: number;
  duty?: Duty;
  last?: Duty;
};
export type TeamError =
  "trust" | "room" | "food" | "fund" | "busy" | "kitchen" | "skill" | "rent";
export const doneAt = (d: Duty) =>
  d.shift.ends + commute + (d.walk ?? 0) + rest;
export function stages(d: Duty) {
  const { started, ends } = d.shift;
  const travel = commute + (d.walk ?? 0);
  return [
    started - travel - lunch,
    started - travel,
    started,
    ends,
    ends + travel,
    doneAt(d),
  ];
}
export function phase(d: Duty, now: number) {
  return stages(d).filter((t) => now >= t).length;
}

// Public pose data only. Avoid transmitting food, balances, tenancy and shift identifiers.
export function commutePose(m: Member | undefined, road: number, now: number) {
  const d = m?.duty;
  if (!m || !d || d.shift.road !== road || now >= d.shift.ends + commute)
    return;
  return {
    name: m.name,
    look: m.look,
    gate: d.gate,
    started: d.shift.started,
    ends: d.shift.ends,
  };
}
export type CommutePose = NonNullable<ReturnType<typeof commutePose>>;
