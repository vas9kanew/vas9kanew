import { concurrentTick } from "./tick.js";
import { test, expect, vi } from "vitest";
import { randomInt, randomUUID } from "node:crypto";
import { Pool } from "pg";
import { storage } from "../src/server/storage.js";
import { parseCommand } from "../src/shared/world.js";
import { quarters, fareFor, minimumCash } from "../src/shared/lodging.js";
import { spawn, type Intent } from "../src/shared/layout.js";
import { blockPlan } from "../src/shared/houses.js";
import { term } from "../src/shared/housing.js";
const url = process.env.TEST_DATABASE_URL;
test("only the server sets rent, identity and pass expiration", () => {
  const c = { type: "recommend", road: 1, room: 1, revision: 2 };
  expect(parseCommand(JSON.stringify(c))).toEqual(c);
  for (const changes of [
    { room: 0 },
    { room: 9 },
    { room: 1.1 },
    { road: -1 },
    { site: 1 },
    { price: 0 },
    { resident: 1 },
  ])
    expect(parseCommand(JSON.stringify({ ...c, ...changes }))).toBeNull();
  const pass = { type: "team", action: "lodge", choice: "pass", revision: 0 };
  expect(parseCommand(JSON.stringify(pass))).toEqual(pass);
  for (const patch of [{ until: 5 }, { choice: "fake" }, { fee: 0 }])
    expect(parseCommand(JSON.stringify({ ...pass, ...patch }))).toBeNull();
  expect(minimumCash(1, 1)).toBe(17);
  expect(fareFor(1, 2)).toBe(4);
  expect(minimumCash(3, 1)).toBe(25);
});
test.skipIf(!url)(
  "one numbered dorm place, a single debit across tabs, bedroom fallback and covered auto duty",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      id = randomUUID();
    vi.useFakeTimers({ toFake: ["Date"] });
    const t = 880000 * term + 1000;
    vi.setSystemTime(t);
    const read = async () => (await db.read(id))!;
    const cmd = async (c: Intent, rev?: number) =>
      (await db.apply(id, { ...c, revision: rev ?? (await read()).revision }))
        .state.player!;
    const patch = async (data: object) =>
      pool.query(
        "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
        [id, data],
      );
    try {
      await db.migrate();
      await db.create(id);
      await db.customize(id, "Test", 0);
      await patch({ studioUnit: randomInt(400001, 420000) * 16, coins: 100 });
      const p = await cmd({
        type: "team",
        action: "invite",
        name: "Anna",
        look: 1,
      });
      expect(quarters(p, t)).toMatchObject({ number: p.unit, fee: 3 });
      const pay = { type: "team", action: "lodge", choice: "pass" } as const,
        rev = (await read()).revision;
      await Promise.all([cmd(pay, rev), cmd(pay, rev)]);
      expect((await read()).player).toMatchObject({
        coins: 94,
        member: { passUntil: t + term },
      });
      expect((await cmd(pay)).coins).toBe(94);
      const auto = await cmd({
        type: "team",
        action: "automatic",
        enabled: true,
      });
      vi.setSystemTime(auto.member!.trainedAt!);
      await db.advance(Date.now());
      const active = (await read()).player!;
      expect(active.member?.duty?.fee).toBe(0);
      expect(active.coins).toBe(94);
      expect(quarters(active, t + term).fee).toBe(3);
      const apartment = {
        ...spawn,
        unit: p.unit,
        plan: blockPlan(6, 2),
        member: p.member,
        decor: { 2: { items: [["bed", 0, 0, 0]], paint: 0 } },
      };
      await patch(apartment);
      const home = await cmd({ type: "team", action: "lodge", choice: "home" });
      expect(quarters(home, t)).toMatchObject({ room: 2, fee: 0 });
      expect(
        quarters(
          await cmd({ type: "team", action: "lodge", choice: "dorm" }),
          t,
        ).fee,
      ).toBe(3);
      await patch({ decor: { 2: { items: [], paint: 0 } } });
      expect(
        (await cmd({ type: "team", action: "lodge", choice: "home" }))
          .teamError,
      ).toBe("room");
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  20000,
);
test.skipIf(!url)(
  "one studio, two applicants, real owner revenue, renewal, release and autonomous move",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      ids = [randomUUID(), randomUUID()];
    const road = randomInt(220000, 240000) * 3 + 1,
      site = 2 * road - 1;
    vi.useFakeTimers({ toFake: ["Date"] });
    const t = 870000 * term + 1000;
    vi.setSystemTime(t);
    const cmd = async (i: number, c: Intent) =>
      (
        await db.apply(ids[i], {
          ...c,
          revision: (await db.read(ids[i]))!.revision,
        })
      ).state.player!;
    const propose = (i: number, room: number) =>
      cmd(i, { type: "recommend", road, room });
    const money = async () =>
      Number(
        (await pool.query("SELECT income FROM sites WHERE id=$1", [site]))
          .rows[0].income,
      );
    try {
      await db.migrate();
      for (const id of ids) {
        await db.create(id);
        await db.customize(id, "Test", 0);
        await pool.query(
          "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
          [id, { studioUnit: road * 16, coins: 100 }],
        );
      }
      const owner = (await db.read(ids[0]))!.player!.unit;
      await pool.query(
        "INSERT INTO sites(id,plan,builder,floors,ready) VALUES($1,$2,$3,1,0)",
        [site, blockPlan(6), owner],
      );
      expect(await propose(0, 2)).toMatchObject({
        recommendation: "budget",
        vacantStudios: 1,
      });
      const race = await Promise.all([propose(0, 1), propose(1, 3)]);
      expect(race.map((r) => r.recommendation).sort()).toEqual([
        "full",
        "moved",
      ]);
      const winner = race[0].recommendation === "moved" ? 1 : 3;
      const state = await propose(0, winner);
      expect(state.recommendation).toBe("occupied");
      expect(state.vacantStudios).toBe(0);
      expect(state.coins).toBe(100);
      expect(state.citizens![winner - 1]).toMatchObject({
        cash: 10,
        rental: { site, floor: 1, section: 1, until: t + term },
      });
      expect(await money()).toBe(6);
      const move = {
        type: "estate",
        action: "move",
        site,
        value: 1101,
      } as const;
      expect((await cmd(1, move)).lease).toBeUndefined();
      const payout = await cmd(0, {
        type: "estate",
        action: "withdraw",
        site,
        value: 0,
      });
      expect(payout.coins).toBe(106);
      expect(payout.site?.workers).toEqual([1101]);
      await pool.query(
        "UPDATE city_clones SET due=$1 WHERE home BETWEEN $2 AND $3",
        [t + 3 * term, road, road + 2],
      );
      await pool.query(
        "UPDATE city_clones SET member=jsonb_set(member,'{cash}','40') WHERE home=$1 AND room=$2",
        [road, winner],
      );
      const tick = async (now: number) => {
        vi.setSystemTime(now);
        await concurrentTick(db, now);
      };
      await tick(t + term);
      expect(await money()).toBe(6);
      await pool.query("UPDATE sites SET listed=false WHERE id=$1", [site]);
      await tick(t + 2 * term);
      expect(
        (await pool.query("SELECT 1 FROM leases WHERE site=$1", [site]))
          .rowCount,
      ).toBe(0);
      expect(await money()).toBe(6);
      await pool.query("UPDATE sites SET listed=true WHERE id=$1", [site]);
      await pool.query(
        "UPDATE city_clones SET due=$1,action='finish' WHERE home=$2 AND room=2",
        [Date.now(), road],
      );
      await tick(Date.now());
      const commuter = (await cmd(0, { type: "census" })).citizens![1];
      expect(commuter).toMatchObject({
        rental: { site },
        cash: 18 + 12 - 4 - 8,
      });
      expect(await money()).toBe(12);
      expect(
        (
          await pool.query(
            "SELECT count(*)::int AS n FROM housing_payments WHERE site=$1",
            [site],
          )
        ).rows[0].n,
      ).toBe(3);
      await pool.query(
        "UPDATE city_clones SET due=$1 WHERE home BETWEEN $2 AND $3",
        [t + 4 * term, road, road + 2],
      );
      await tick(t + 3 * term);
      const empty = await cmd(1, { type: "census" });
      expect(empty.citizens![1].rental).toBeFalsy();
      expect(empty.vacantStudios).toBe(1);
      expect(await money()).toBe(12);
      expect((await cmd(1, move)).lease?.site).toBe(site);
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  30000,
);
