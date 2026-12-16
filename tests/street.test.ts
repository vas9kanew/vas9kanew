import { test, expect } from "vitest";
import { spawn, type Player } from "../src/shared/layout.js";
import {
  streetAction,
  gate,
  market,
  workshop,
  pavement,
  today,
} from "../src/shared/street.js";
import { parseCommand, decide } from "../src/shared/world.js";
import { gear, coolerLimit } from "../src/shared/gear.js";
import { presence } from "../src/server/neighbors.js";
import { transit, ahead } from "../src/shared/building.js";
import { studio } from "../src/shared/houses.js";
const base: Player = {
  ...spawn,
  unit: 1,
  plan: studio,
  x: 0,
  z: -1,
  hall: { x: 2, z: 3, floor: 1 },
};
const now = 5000000;
const outside = streetAction(base, { type: "outside" }, now)!;
test("access from ground level only and return by own entrance", () => {
  for (const p of [
    { ...base, hall: undefined },
    { ...base, x: 5 },
    { ...base, hall: { ...base.hall!, floor: 2 } },
    { ...base, until: now + 1 },
  ]) {
    expect(streetAction(p, { type: "outside" }, now)).toBeUndefined();
  }
  expect(outside.hall?.floor).toBe(0);
  expect(ahead(outside)).toBeUndefined();
  expect(
    transit({ ...outside, x: 0, z: -1 }, { type: "lift", floor: 2 }, now),
  ).toBeUndefined();
  expect(
    streetAction({ ...outside, x: market }, { type: "inside" }, now),
  ).toBeUndefined();
  expect(streetAction(outside, { type: "inside" }, now)).toMatchObject(base);
  expect(parseCommand('{"type":"outside","revision":1,"site":3}')).toBeNull();
  expect(parseCommand('{"type":"outside","revision":1}')).toBeTruthy();
  expect(
    decide(
      { light: true, revision: 2, player: base },
      { type: "outside", revision: 1 },
      now,
    ),
  ).toBeNull();
  expect(pavement(outside, { x: 0, z: -6 })).toHaveLength(0);
  expect(pavement(outside, { x: market, z: -4 })).toHaveLength(1);
});
test("market has a daily sample, cooler capacity and delivery checks", () => {
  const at = { ...outside, x: market };
  expect(streetAction(outside, { type: "sample" }, now)).toBeUndefined();
  const sampled = streetAction(at, { type: "sample" }, now)!;
  expect(gear(sampled).cooler).toEqual(["berries"]);
  expect(sampled.tasted).toBe(today(now));
  expect(streetAction(sampled, { type: "sample" }, now + 100)).toBeUndefined();
  expect(
    streetAction(
      {
        ...at,
        gear: { ...gear(at), cooler: Array(coolerLimit).fill("berries") },
      },
      { type: "sample" },
      now,
    ),
  ).toBeUndefined();
  expect(streetAction(at, { type: "collect" }, now)).toBeUndefined();
  const hold = streetAction({ ...at, x: workshop }, { type: "collect" }, now)!;
  expect(streetAction(hold, { type: "deliver" }, now)).toBeUndefined();
  const done = streetAction({ ...hold, x: market }, { type: "deliver" }, now)!;
  expect(done.deliveries).toBe(1);
  expect(streetAction(done, { type: "deliver" }, now)).toBeUndefined();
});
test("public street spans two plots, with separate gates and no room data", () => {
  const pool = presence(() => {});
  const tenant = {
    ...outside,
    unit: 7,
    plan: 900500,
    lease: { section: 1, floor: 2, site: 1, door: 0, floors: 4 },
    street: [{ plan: 900500, id: 1, sections: 2, floors: 4, building: false }],
  };
  const villa = {
    ...outside,
    unit: 8,
    plan: 100000,
    lease: { ...tenant.lease, site: 2 },
  };
  expect(gate(tenant)).not.toEqual(
    gate({ ...tenant, lease: { ...tenant.lease, section: 2 } }),
  );
  pool.update("studio", outside);
  pool.update("flat", tenant);
  const list = pool.update("house", villa);
  expect(list).toHaveLength(2);
  expect(list[0]).not.toHaveProperty("street");
  expect(
    pool.update("far", { ...villa, lease: { ...villa.lease, site: 3 } }),
  ).toHaveLength(0);
  expect(pool.update("garden", { ...villa, hall: base.hall })).toHaveLength(0);
});
test("only owned plots can be visited and a remote street cannot open a home", () => {
  const p = { ...outside, owned: [5] };
  expect(streetAction(p, { type: "visit", site: 6 }, now)).toBeUndefined();
  const visit = streetAction(p, { type: "visit", site: 5 }, now)!;
  expect(visit.visiting).toBe(3);
  expect(
    streetAction({ ...visit, x: gate(p) }, { type: "inside" }, now),
  ).toBeUndefined();
  const back = streetAction(visit, { type: "visit", site: 0 }, now)!;
  expect(back.visiting).toBeUndefined();
  expect(back.x).toBe(gate(p));
});

import { storage } from "../src/server/storage.js";
import { randomUUID } from "node:crypto";
import { designs } from "../src/shared/estate.js";
import { Pool } from "pg";
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "public plot projection and persisted return position",
  async () => {
    const owner = randomUUID(),
      db = storage(url!),
      fixture = new Pool({ connectionString: url });
    try {
      await db.migrate();
      await db.create(owner);
      await db.customize(owner, "Linden", 0);
      const state = (await db.read(owner))!;
      const project = await db.apply(owner, {
        type: "estate",
        action: "build",
        site: 0,
        value: designs(0)[0],
        revision: state.revision,
      });
      const p = project.state.player!,
        site = p.site!.id;
      await fixture.query("UPDATE rooms SET player=$2 WHERE owner_hash=$1", [
        owner,
        { ...p, x: 0, z: -1, hall: base.hall },
      ]);
      const start = await db.apply(owner, {
        type: "outside",
        revision: project.state.revision,
      });
      const visit = await db.apply(owner, {
        type: "visit",
        site,
        revision: start.state.revision,
      });
      const lot = visit.state.player!.street!.find((l) => l.id === site)!;
      expect(lot).toEqual({
        id: site,
        plan: designs(0)[0],
        floors: 1,
        sections: 1,
        building: true,
      });
      const back = await db.apply(owner, {
        type: "visit",
        site: 0,
        revision: visit.state.revision,
      });
      const inside = await db.apply(owner, {
        type: "inside",
        revision: back.state.revision,
      });
      expect(inside.state.player?.hall).toEqual(base.hall);
      expect((await db.read(owner))!.player?.street).toBeUndefined();
    } finally {
      await fixture.end();
      await db.close();
    }
  },
  15000,
);
