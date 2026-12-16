import * as T from "three";
import { hall } from "./hall.js";
import { apartment } from "./flat.js";
import { detached, shellId, studio } from "../shared/houses.js";
import { residence, available, joinPoint } from "../shared/building.js";
import type { Player } from "../shared/layout.js";

// The building stays resident. Only the local player's apartment ever exists here.
export function building(scene: T.Scene) {
  const floors = new Map<number, ReturnType<typeof hall>>();
  let lease: Player["lease"],
    levels: number[] = [],
    unit = 0,
    active = studio,
    signature = "",
    room: ReturnType<typeof apartment> | undefined,
    queued = 0;
  function get(f: number) {
    let layer = floors.get(f);
    if (!layer) {
      layer = hall(unit, f, active, lease);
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
  function trim(keep?: number) {
    for (const [floor, layer] of floors) {
      if (floor === keep || levels.includes(floor)) continue;
      layer.dispose();
      floors.delete(floor);
    }
  }
  function mount(p: Player, keep?: number) {
    if (
      JSON.stringify(lease) !== JSON.stringify(p.lease) ||
      unit !== (p.studioUnit ?? p.unit ?? 0) ||
      shellId(active) !== shellId(p.plan)
    ) {
      cancelAnimationFrame(queued);
      for (const floor of floors.values()) floor.dispose();
      floors.clear();
      unit = p.studioUnit ?? p.unit ?? 0;
      lease = p.lease;
      levels = [];
      active = p.plan ?? 0;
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
    const shift = unit ? joinPoint(plan, unit, lease) : { x: 0, z: 0 };
    const landing = level ? get(level) : undefined;
    cancelAnimationFrame(queued);
    // Keep the current floor, its immediate neighbors, lobby and home ready.
    // Never build a whole tower on apartment entry.
    levels = [home, level, 1];
    if (p.hall && level && !detached(active)) {
      levels = available(p).filter(
        (f) => Math.abs(f - level) <= 1 || f === home || f === 1,
      );
      queued = requestAnimationFrame(warm);
    }
    trim(keep);
    room.root.visible = level === home;
    room.root.position.set(p.hall ? -shift.x : 0, 0, p.hall ? -shift.z : 0);
    if (landing) {
      landing.root.position.set(p.hall ? 0 : shift.x, 0, p.hall ? 0 : shift.z);
      landing.root.visible = !p.upstairs;
    }
    return { room, landing, shift };
  }
  return { mount, trim };
}
