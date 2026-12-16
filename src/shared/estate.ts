import { blockPlan, detached, houses, project, projectId } from "./houses.js";
import { flat, encode } from "./flat.js";
import { doorstep } from "./building.js";
export type Estate = {
  type: "estate";
  action:
    | "studio"
    | "mail"
    | "pay"
    | "return"
    | "list"
    | "withdraw"
    | "build"
    | "open"
    | "finish"
    | "facade"
    | "extend"
    | "raise"
    | "annex"
    | "move"
    | "stairs";
  site: number;
  value: number;
};
export type Lease = {
  site: number;
  floor: number;
  section: number;
  door: number;
  floors: number;
};
export type Site = {
  id: number;
  plan: number;
  floors: number;
  sections: number;
  ready: number;
  mine: boolean;
  taken: number[];
  workers?: number[];
  listed?: boolean;
  income?: number;
};
export function designs(k: number) {
  if (k >= 5) return [blockPlan(k)];
  return houses[k].forms.map((form, i) => {
    const id = projectId(k, form, 0, 0),
      entry = doorstep(id);
    const j = flat(id).findIndex(
      (c) => c.x === entry.x && c.z + 2.5 === entry.z,
    );
    const ids = i % 2 ? [1, 4, 2, 0, 3] : [1, 2, 4, 3, 0];
    ids.splice(j, 0, 5);
    return projectId(k, form, encode(ids), 0);
  });
}
export const approved = houses.flatMap((_, k) => designs(k));
export const slot = (section: number, floor: number, door: number) =>
  section * 1000 + floor * 100 + door + 1;
export function resolve(s: Site, value: number) {
  const section = Math.floor(value / 1000),
    floor = Math.floor((value % 1000) / 100),
    door = (value % 100) - 1;
  const solo = detached(s.plan);
  if (
    s.ready ||
    section < 1 ||
    section > s.sections ||
    floor < 1 ||
    floor > (solo ? 1 : s.floors) ||
    door < 0 ||
    door > (solo ? 0 : 3) ||
    (solo && !s.mine)
  )
    return;
  return {
    lease: { section, floor, door, site: s.id, floors: s.floors },
    plan: solo ? s.plan : blockPlan(project(s.plan).kind, door),
  };
}
export function upgrade(s: Site, a: Estate["action"]) {
  if (s.ready || !s.mine) return;
  const solo = detached(s.plan),
    p = project(s.plan);
  if (a === "raise" && s.floors < (solo ? 2 : 6))
    return { ...s, floors: s.floors + 1 };
  if (a === "annex" && !solo && s.sections === 1) return { ...s, sections: 2 };
  if (a === "extend" && solo && !p.expanded)
    return { ...s, plan: s.plan + 40000 };
  if (a === "facade" && solo && !p.improved)
    return { ...s, plan: s.plan + 20000 };
}
