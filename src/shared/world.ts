export const room = {
  id: "room.first",
  lamp: "lamp.bedside",
  initialLight: true,
} as const;
export type State = { revision: number; light: boolean };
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
export type Reply = { type: "snapshot"; state: State } | { type: "invalid" };
export function parseCommand(raw: string): SetLamp | null {
  let c;
  try {
    c = JSON.parse(raw);
  } catch {
    return null;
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
export function decide(state: State, c: SetLamp): LightChanged | null {
  if (c.revision !== state.revision || c.on === state.light) return null;
  return {
    type: "lightChanged",
    target: c.target,
    on: c.on,
    revision: state.revision + 1,
  };
}
