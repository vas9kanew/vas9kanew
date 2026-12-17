export const initialFund = 300;
export const roles = {
  pack: {
    ru: "Упаковщик",
    en: "Packer",
    seconds: 15,
    wage: 12,
    required: 0,
    slots: 2,
  },
  till: {
    ru: "Кассир",
    en: "Cashier",
    seconds: 25,
    wage: 22,
    required: 2,
    slots: 1,
  },
};
export type Role = keyof typeof roles;
export const roleIds = Object.keys(roles) as Role[];
export const isRole = (v: unknown): v is Role =>
  typeof v === "string" && Object.hasOwn(roles, v);
export type Work =
  | { type: "vacancies" }
  | { type: "startShift"; role: Role }
  | { type: "finishShift"; id: number };
export type Board = {
  fund: number;
  free: Record<Role, number>;
  error?: "trust" | "busy" | "fund" | "skill";
};
export type Shift = {
  retail?: boolean;
  journey?: { from: number; mode: import("./travel.js").Mode; fare: number };
  id: number;
  role: Role;
  road: number;
  started: number;
  ends: number;
  wage: number;
};
export type WorkPose = Pick<Shift, "started" | "ends" | "role">;
export type Career = {
  paidAt: number;
  experience: number;
  earned: number;
  last: Shift;
};
