import { test, expect } from "vitest";
import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import { storage } from "../src/server/storage.js";
import { decide, parseCommand } from "../src/shared/world.js";
import { travel, line, stop, parking } from "../src/shared/travel.js";
import { residence } from "../src/shared/building.js";
import { spawn } from "../src/shared/layout.js";
import { blockPlan, studio } from "../src/shared/houses.js";
import { roadNumber } from "../src/shared/street.js";
import type { Estate } from "../src/shared/estate.js";
const atStop = {
  ...spawn,
  unit: 1,
  plan: studio,
  x: stop,
  z: -4,
  hall: { floor: 0, x: 0, z: 0 },
};
const bus = { type: "travel", road: 2, mode: "bus", revision: 0 } as const;
test("server validates line, mode, fare, departure and duration", () => {
  expect(parseCommand(JSON.stringify(bus))).toEqual(bus);
  for (const patch of [{ fare: 0 }, { mode: "taxi" }, { road: 0 }])
    expect(parseCommand(JSON.stringify({ ...bus, ...patch }))).toBeNull();
  expect(line(atStop)).toEqual([1, 2, 3]);
  for (const player of [
    { ...atStop, x: 5 },
    { ...atStop, coins: 1 },
    { ...atStop, until: 5 },
    { ...atStop, hall: undefined },
  ])
    expect(travel(player, bus, 1)).toBeUndefined();
  expect(travel(atStop, { ...bus, road: 4 }, 1)).toBeUndefined();
  const next = travel(atStop, bus, 1)!;
  expect(next).toMatchObject({ coins: 98, until: 7001, visiting: 2 });
  expect(travel(next, { ...bus, road: 1 }, 7000)).toBeUndefined();
  expect(travel(next, { ...bus, road: 1, mode: "walk" }, 7001)).toMatchObject({
    coins: 98,
    until: 21001,
  });
  expect(
    decide(
      { player: next, light: false, revision: 1 },
      { type: "wave", revision: 1 },
      5000,
    ),
  ).toBeNull();
});
test("car stays parked when owner walks", () => {
  const buy = { type: "buyCar" } as const;
  expect(travel(atStop, buy, 1)).toBeUndefined();
  const bought = travel({ ...atStop, x: parking }, buy, 1)!;
  expect(bought.coins).toBe(35);
  expect(travel(bought, buy, 2)).toBeUndefined();
  const away = travel(bought, { ...bus, mode: "car" }, 3)!;
  expect(away).toMatchObject({ car: 2, coins: 34, until: 4003 });
  const walked = travel(away, { ...bus, road: 1, mode: "walk" }, 4003)!;
  expect(walked.car).toBe(2);
  expect(
    travel({ ...walked, x: parking }, { ...bus, mode: "car" }, 20000),
  ).toBeUndefined();
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "released address goes back to market, one renter wins, fallback studio stays free",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url });
    const [a, b, c] = [randomUUID(), randomUUID(), randomUUID()];
    try {
      await db.migrate();
      for (const id of [a, b, c]) {
        await db.create(id);
        await db.customize(id, "Test", 0);
      }
      async function send(
        id: string,
        action: Estate["action"],
        site = 0,
        value = 0,
      ) {
        const { revision } = (await db.read(id))!;
        return (
          await db.apply(id, { type: "estate", action, site, value, revision })
        ).state.player!;
      }
      const first = await send(a, "build", 0, blockPlan(5)),
        second = await send(a, "build", 0, blockPlan(6));
      const one = first.site!.id,
        two = second.site!.id,
        origin = first.unit!;
      await pool.query("UPDATE sites SET ready=0 WHERE id=ANY($1)", [
        [one, two],
      ]);
      await send(a, "move", one, 1103);
      expect((await send(a, "mail")).studios).toContain(origin);
      await send(a, "move", two, 1101);
      expect((await send(a, "mail")).listings![0]).toMatchObject({
        id: one,
        free: 16,
      });
      const race = await Promise.all(
        [b, c].map((id) => send(id, "studio", 0, origin)),
      );
      expect(race.filter((p) => p.studioPaid)).toHaveLength(1);
      const tenant = race[0].studioPaid ? b : c;
      const rented = (await db.read(tenant))!.player!;
      expect(rented.coins).toBe(92);
      expect(rented.unit).not.toBe(origin);
      expect(residence(rented)).toEqual(residence(first));
      expect(roadNumber(rented)).toBe(roadNumber(first));
      const back = await send(a, "return", two);
      expect(back.studioUnit).not.toBe(origin);
      expect(back.coins).toBe(92);
      expect((await db.read(tenant))!.player!.studioUnit).toBe(origin);
      await send(tenant, "return");
      expect((await send(a, "mail")).studios).toContain(origin);
    } finally {
      await db.close();
      await pool.end();
    }
  },
  20000,
);
test.skipIf(!url)(
  "reconnect restores a single paid ticket after a duplicate command",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      id = randomUUID();
    try {
      await db.migrate();
      await db.create(id);
      await pool.query("UPDATE rooms SET player=$2 WHERE owner_hash=$1", [
        id,
        atStop,
      ]);
      const results = await Promise.all([db.apply(id, bus), db.apply(id, bus)]);
      expect(results.filter((r) => r.event)).toHaveLength(1);
      const other = storage(url!);
      try {
        expect((await other.read(id))!.player).toMatchObject({
          coins: 98,
          trip: { from: 1, to: 2, mode: "bus" },
        });
      } finally {
        await other.close();
      }
    } finally {
      await pool.end();
      await db.close();
    }
  },
  15000,
);
