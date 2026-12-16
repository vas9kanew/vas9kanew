import { address, type Neighbor } from "../shared/building.js";
import { gear } from "../shared/gear.js";
import type { Player } from "../shared/layout.js";

export function presence(
  publish: (owner: string, floor: number, list: Neighbor[]) => void,
) {
  type Entry = { zone: string; floor: number; public: Neighbor };
  const floors = new Map<string, Map<string, Entry>>(),
    current = new Map<string, Entry>();
  const list = (zone: string, owner: string) =>
    Array.from(floors.get(zone) ?? [])
      .filter(([key]) => key !== owner)
      .map(([, entry]) => entry.public);
  function notify(zone: string) {
    for (const [owner, entry] of floors.get(zone) ?? [])
      publish(owner, entry.floor, list(zone, owner));
  }
  function leave(owner: string) {
    const old = current.get(owner);
    if (!old) return;
    current.delete(owner);
    const group = floors.get(old.zone)!;
    group.delete(owner);
    if (!group.size) floors.delete(old.zone);
    else notify(old.zone);
  }
  function update(owner: string, p?: Player) {
    if (!p?.hall || !p.unit) {
      leave(owner);
      return [];
    }
    const { floor } = p.hall,
      zone = address(p.unit).block + "/" + floor;
    const previous = current.get(owner);
    if (previous?.zone !== zone) leave(owner);
    const entry = {
      zone,
      floor,
      public: {
        id: ((p.unit - 1) % 16) + 1,
        name: p.name ?? "•",
        x: p.x,
        z: p.z,
        look: gear(p).look,
        wave: p.wave ?? 0,
      },
    };
    if (!floors.has(zone)) floors.set(zone, new Map());
    current.set(owner, entry);
    floors.get(zone)!.set(owner, entry);
    if (
      !previous ||
      previous.zone !== zone ||
      JSON.stringify(previous.public) !== JSON.stringify(entry.public)
    )
      notify(zone);
    return list(zone, owner);
  }
  return { update, leave };
}
