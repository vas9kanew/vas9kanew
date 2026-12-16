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
    const p = state.player ?? spawn;
    const player =
      c.type === "shirt" ? { ...p, shirt: c.shirt } : walk(p, c.x, c.z, now);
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
