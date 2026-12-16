import { count, entry, route, problem, validFinish } from "./flat.js";
import { layout, walk, spawn, type Intent, type Player } from "./layout.js";
export const room = {
  id: layout.id,
  lamp: "lamp.bedside",
  initialLight: true,
} as const;
export type State = { revision: number; player?: Player; light: boolean };
export type SetLamp = {
  type: "setLamp";
  target: typeof room.lamp;
  on: boolean;
  revision: number;
};
export type LightChanged = {
  type: "lightChanged";
  target: typeof room.lamp;
  on: boolean;
  revision: number;
};
export type Command = SetLamp | (Intent & { revision: number });
export type Reply = { type: "snapshot"; state: State } | { type: "invalid" };
export function parseCommand(raw: string): Command | null {
  let c;
  try {
    c = JSON.parse(raw);
  } catch {
    return null;
  }
  if (c && Number.isSafeInteger(c.revision) && c.revision >= 0) {
    if (
      c.type === "furnish" &&
      Object.keys(c).length === 4 &&
      Number.isInteger(c.room) &&
      c.room >= 0 &&
      c.room < 6 &&
      validFinish(c.finish)
    )
      return c;
    if (
      c.type === "plan" &&
      Object.keys(c).length === 4 &&
      Number.isInteger(c.plan) &&
      c.plan >= 0 &&
      c.plan < count &&
      Number.isInteger(c.index) &&
      c.index >= 0 &&
      c.index < 6
    )
      return c;
    if (
      c.type === "walk" &&
      Object.keys(c).length === 4 &&
      Number.isFinite(c.x) &&
      Number.isFinite(c.z)
    )
      return c;
    if (
      c.type === "shirt" &&
      Object.keys(c).length === 3 &&
      [0, 1, 2].includes(c.shirt)
    )
      return c;
  }
  if (
    !c ||
    c.type !== "setLamp" ||
    c.target !== room.lamp ||
    typeof c.on !== "boolean" ||
    !Number.isSafeInteger(c.revision) ||
    c.revision < 0 ||
    Object.keys(c).length !== 4
  )
    return null;
  return c;
}
export function decide(
  state: State,
  c: Command,
  now = Date.now(),
):
  | LightChanged
  | { type: "playerChanged"; revision: number; player: Player }
  | null {
  if (c.revision !== state.revision) return null;
  if (c.type !== "setLamp") {
    const p: Player =
      state.player?.plan === undefined
        ? { ...spawn, ...entry(0, 0), shirt: state.player?.shirt ?? 0, plan: 0 }
        : state.player;
    let player: Player;
    if (c.type === "plan")
      player = {
        ...spawn,
        ...entry(c.plan, c.index),
        shirt: p.shirt,
        plan: c.plan,
        decor: p.decor,
      };
    else if (c.type === "furnish") {
      if (now < p.until || problem(p.plan!, c.room, c.finish, p, p.decor))
        return null;
      player = { ...p, decor: { ...p.decor, [c.room]: c.finish } };
    } else if (c.type === "shirt") player = { ...p, shirt: c.shirt };
    else {
      if (now < p.until) return null;
      const path = route(p.plan!, p, c, p.decor);
      if (!path.length) return null;
      let length = 0,
        last: { x: number; z: number } = p;
      for (const pt of path) {
        length += Math.hypot(pt.x - last.x, pt.z - last.z);
        last = pt;
      }
      player = { ...p, ...last, path, until: now + length * 245 };
    }
    return player
      ? { type: "playerChanged", revision: state.revision + 1, player }
      : null;
  }
  if (c.revision !== state.revision || c.on === state.light) return null;
  return {
    type: "lightChanged",
    target: c.target,
    on: c.on,
    revision: state.revision + 1,
  };
}
