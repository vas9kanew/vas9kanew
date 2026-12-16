import { commutePose } from "../shared/team.js";
import { onStreet, roadNumber } from "../shared/street.js";
import { detached, shellId } from "../shared/houses.js";
import { ahead, address, type Neighbor } from "../shared/building.js";
import { gear } from "../shared/gear.js";
import type { Player } from "../shared/layout.js";

export function presence(
  publish: (owner: string, floor: number, list: Neighbor[]) => void,
  patch?: (
    owner: string,
    floor: number,
    person: Neighbor,
    full: () => Neighbor[],
    positionOnly: boolean,
  ) => void,
) {
  type Entry = { zone: string; floor: number; public: Neighbor };
  const floors = new Map<string, Map<string, Entry>>(),
    current = new Map<string, Entry>();
  const list = (zone: string, owner: string) =>
    Array.from(floors.get(zone) ?? [])
      .filter(([key]) => key !== owner)
      .map(([, entry]) => entry.public);
  const watching = new Map<string, string>(),
    audiences = new Map<string, Set<string>>();
  function unwatch(owner: string) {
    const key = watching.get(owner);
    if (!key) return;
    watching.delete(owner);
    const set = audiences.get(key)!;
    set.delete(owner);
    if (!set.size) audiences.delete(key);
  }
  function preview(owner: string) {
    const key = watching.get(owner);
    return key
      ? { floor: Number(key.split("/")[1]), list: list(key, owner) }
      : undefined;
  }
  function watch(owner: string, p?: Player) {
    const floor = ahead(p),
      key = floor && p?.unit ? zoneOf(p) + "/" + floor : undefined;
    if (key === watching.get(owner)) return;
    unwatch(owner);
    if (!key || !floor) return;
    watching.set(owner, key);
    if (!audiences.has(key)) audiences.set(key, new Set());
    audiences.get(key)!.add(owner);
    publish(owner, floor, list(key, owner));
  }
  function notify(zone: string) {
    for (const owner of audiences.get(zone) ?? [])
      publish(owner, Number(zone.split("/")[1]), list(zone, owner));
    for (const [owner, entry] of floors.get(zone) ?? [])
      publish(owner, entry.floor, list(zone, owner));
  }
  const arriving = new Map<string, ReturnType<typeof setTimeout>>();
  function leave(owner: string) {
    clearTimeout(arriving.get(owner));
    arriving.delete(owner);
    unwatch(owner);
    const old = current.get(owner);
    if (!old) return;
    current.delete(owner);
    const group = floors.get(old.zone)!;
    group.delete(owner);
    if (!group.size) floors.delete(old.zone);
    notify(old.zone);
  }
  function update(owner: string, p?: Player, wantList = true) {
    if (!p?.hall || !p.unit || (detached(p.plan) && !onStreet(p))) {
      if (current.has(owner) || arriving.has(owner)) leave(owner);
      watch(owner, p);
      return [];
    }
    // Do not announce passengers to the destination until the cabin arrives.
    if (!p.path && p.until > Date.now()) {
      leave(owner);
      const key = zoneOf(p) + "/" + p.hall.floor;
      arriving.set(
        owner,
        setTimeout(() => {
          arriving.delete(owner);
          update(owner, p);
        }, p.until - Date.now()),
      );
      return list(key, owner);
    }
    const { floor } = p.hall,
      zone = zoneOf(p) + "/" + floor;
    const previous = current.get(owner);
    if (previous?.zone !== zone) leave(owner);
    watch(owner, p);
    const entry = {
      zone,
      floor,
      public: {
        id: onStreet(p)
          ? p.unit
          : p.lease
            ? (p.lease.floor - 1) * 4 + p.lease.door + 1
            : (((p.studioUnit ?? p.unit) - 1) % 16) + 1,
        name: p.name ?? "•",
        companion: onStreet(p)
          ? commutePose(p.member, roadNumber(p), Date.now())
          : undefined,
        x: p.x,
        z: p.z,
        look: gear(p).look,
        wave: p.wave ?? 0,
        working: p.shift
          ? { started: p.shift.started, ends: p.shift.ends, role: p.shift.role }
          : undefined,
        reply: p.reply,
      },
    };
    if (!floors.has(zone)) floors.set(zone, new Map());
    current.set(owner, entry);
    floors.get(zone)!.set(owner, entry);
    if (!previous || previous.zone !== zone) notify(zone);
    else {
      const before = previous.public,
        after = entry.public;
      const sameDetails =
        before.id === after.id &&
        before.name === after.name &&
        before.wave === after.wave &&
        before.reply === after.reply &&
        JSON.stringify(before.look) === JSON.stringify(after.look) &&
        JSON.stringify(before.working) === JSON.stringify(after.working) &&
        JSON.stringify(before.companion) === JSON.stringify(after.companion);
      if (sameDetails && before.x === after.x && before.z === after.z)
        return wantList ? list(zone, owner) : [];

      if (!patch) notify(zone);
      else {
        // Membership is unchanged. Only send the moving avatar.
        const deliver = (target: string) => {
          if (target !== owner)
            patch(
              target,
              floor,
              entry.public,
              () => list(zone, target),
              sameDetails,
            );
        };
        audiences.get(zone)?.forEach(deliver);
        floors.get(zone)?.forEach((_, target) => deliver(target));
      }
    }
    return wantList ? list(zone, owner) : [];
  }
  return { update, leave, preview };
}

function zoneOf(p: Player) {
  if (onStreet(p)) return "street." + roadNumber(p);
  return p.lease
    ? "site." + p.lease.site + "." + p.lease.section
    : shellId(p.plan) + "." + address(p.studioUnit ?? p.unit!).block;
}
