import * as T from "three";
import { hall } from "./hall.js";
import { apartment } from "./flat.js";
import { detached, shellId, studio } from "../shared/houses.js";
import { residence, levels, joinPoint } from "../shared/building.js";
import type { Player } from "../shared/layout.js";

// The building stays resident. Only the local player's apartment ever exists here.
export function building(scene: T.Scene) {
  const floors = new Map<number, ReturnType<typeof hall>>();
  let unit = 0,
    active = studio,
    signature = "",
    room: ReturnType<typeof apartment> | undefined,
    queued = 0;
  function get(f: number) {
    let layer = floors.get(f);
    if (!layer) {
      layer = hall(unit, f, active);
      layer.root.visible = false;
      scene.add(layer.root);
      floors.set(f, layer);
    }
    return layer;
  }
  function warm() {
    const next = levels.find((n) => !floors.has(n));
    if (next) {
      get(next);
      queued = requestAnimationFrame(warm);
    }
  }
  function mount(p: Player) {
    if (unit !== (p.unit ?? 0) || shellId(active) !== shellId(p.plan)) {
      cancelAnimationFrame(queued);
      for (const floor of floors.values()) floor.dispose();
      floors.clear();
      unit = p.unit ?? 0;
      active = p.plan ?? 0;
      if (unit && !detached(active)) queued = requestAnimationFrame(warm);
    }
    const plan = p.plan ?? 0,
      key = plan + JSON.stringify(p.decor ?? {});
    if (!room || key !== signature) {
      room?.dispose();
      room = apartment(plan, p.decor);
      scene.add(room.root);
      signature = key;
    }
    for (const layer of floors.values()) layer.root.visible = false;
    const home = unit ? residence(p).floor : 0,
      level = p.hall?.floor ?? home;
    const shift = unit ? joinPoint(plan, unit) : { x: 0, z: 0 };
    const landing = level ? get(level) : undefined;
    room.root.visible = level === home;
    room.root.position.set(p.hall ? -shift.x : 0, 0, p.hall ? -shift.z : 0);
    if (landing) {
      landing.root.position.set(p.hall ? 0 : shift.x, 0, p.hall ? 0 : shift.z);
      landing.root.visible = true;
    }
    return { room, landing, shift };
  }
  return { mount };
}
