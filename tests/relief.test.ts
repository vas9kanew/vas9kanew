import { test, expect, vi } from "vitest";
import { Pool } from "pg";
import { randomUUID, randomInt } from "node:crypto";
import { storage } from "../src/server/storage.js";
import {
  quoteExit,
  reviewShift,
  standing,
  type RecordBook,
} from "../src/shared/relief.js";
import { cityStep, settleBlock } from "../src/server/citizens.js";
import { parseCommand } from "../src/shared/world.js";
import { residents } from "../src/shared/residents.js";
import type { Intent } from "../src/shared/layout.js";
import { supply } from "../src/shared/market.js";

test("half shift, last hour, reputation recovery and strict server inputs", () => {
  const shift = {
    id: 1,
    role: "pack" as const,
    road: 1,
    started: 0,
    ends: 480000,
    wage: 80,
  };
  expect(quoteExit(shift, 240000)).toMatchObject({
    pay: 32,
    earned: 40,
    penalty: 8,
    change: -2,
  });
  expect(quoteExit(shift, 450000)).toMatchObject({ pay: 74, change: -1 });
  for (let t = 1; t < 480000; t += 1000) {
    const q = quoteExit(shift, t);
    expect(q.pay + q.penalty + q.remaining).toBe(80);
    expect(q.pay).toBeGreaterThanOrEqual(quoteExit(shift, t - 1).pay);
  }
  let book: RecordBook = {};
  for (const delta of [-2, 1, 0, -1]) book = reviewShift(book, 2, delta);
  expect(standing(book, 1).recovery).toBe(0);
  expect(standing(book, 2).recovery).toBe(2);
  for (const delta of [1, 0, 1, 1]) book = reviewShift(book, 2, delta);
  expect(standing(book, 2).recovery).toBe(0);
  const c = { type: "release", id: 1, mode: "leave", clone: true, revision: 2 };
  expect(parseCommand(JSON.stringify(c))).toEqual(c);
  for (const patch of [
    { clone: 1 },
    { mode: "sick" },
    { id: -1 },
    { pay: 80 },
    { now: 0 },
    { room: 2 },
  ])
    expect(parseCommand(JSON.stringify({ ...c, ...patch }))).toBeNull();
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "reserved shift survives an empty till, no unfunded output or duplicate pay",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      client = await pool.connect();
    const road = randomInt(210000, 300000) * 3 + 1;
    try {
      await db.migrate();
      await client.query("BEGIN");
      await client.query(
        "CREATE TEMP TABLE city_clones (LIKE public.city_clones INCLUDING ALL) ON COMMIT DROP",
      );
      await settleBlock(client, road, 0);
      await client.query("DELETE FROM city_clones WHERE room<>1 OR home<>$1", [
        road,
      ]);
      await client.query(
        "INSERT INTO markets(road,stock,day,payroll) VALUES($1,$2,0,12)",
        [road, supply],
      );
      const read = async () =>
        (await client.query("select member,due,action from city_clones"))
          .rows[0];
      const funds = async () =>
        Number(
          (
            await client.query(
              "select payroll+till as total from markets where road=$1",
              [road],
            )
          ).rows[0].total,
        );
      await cityStep(client, Number((await read()).due));
      const working = await read();
      expect(working.member.reserved).toBe(12);
      expect(await funds()).toBe(0);
      expect(await cityStep(client, Number(working.due))).toBe(true);
      expect(await cityStep(client, Number(working.due))).toBe(false);
      expect((await read()).member).toMatchObject({
        cash: 27,
        earned: 12,
        units: 2,
      });
      expect(await funds()).toBe(3);
      await client.query("UPDATE city_clones SET action='start',due=1000000");
      await cityStep(client, 1000000);
      expect((await read()).member).toMatchObject({
        unpaid: true,
        earned: 12,
        units: 2,
      });
      expect((await read()).action).toBe("purchase");
      expect(await funds()).toBe(3);
    } finally {
      await client.query("ROLLBACK");
      client.release();
      await pool.end();
      await db.close();
    }
  },
);
test.skipIf(!url)(
  "one real replacement, one payment, stale tab rejection, no-cover fallback and cancellation",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      id = randomUUID(),
      road = randomInt(710000, 730000) * 3 + 1;
    const read = async () => (await db.read(id))!;
    const send = async (cmd: Intent) =>
      (await db.apply(id, { ...cmd, revision: (await read()).revision })).state
        .player!;
    const cash = async () =>
      Number(
        (
          await pool.query(
            "select payroll+till as total from markets where road=$1",
            [road],
          )
        ).rows[0].total,
      );
    const now =
      1440000 * 200 +
      Array.from({ length: 1440 }, (_, i) => i).find(
        (t) => residents(road, t * 1000)[0].activity === "rest",
      )! *
        1000;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now - 7500);
    try {
      await db.migrate();
      await db.create(id);
      await db.customize(id, "Alex", 0);
      await pool.query(
        "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
        [
          id,
          {
            studioUnit: road * 16,
            x: -4,
            z: -4,
            hall: { floor: 0, x: 0, z: 0 },
          },
        ],
      );
      await send({ type: "census" });
      await pool.query(
        "UPDATE city_clones SET action='start',due=$2 WHERE home BETWEEN $1::int AND $1+2",
        [road, now + 200000],
      );
      await pool.query(
        "UPDATE city_clones SET member=jsonb_set(member,'{cash}','0') WHERE home=$1 AND room=1",
        [road],
      );
      const start = await send({ type: "startShift", role: "pack" });
      const s = start.shift!;
      vi.setSystemTime(now);
      const cmd = {
        type: "release",
        mode: "handoff",
        clone: false,
        id: s.id,
        revision: (await read()).revision,
      } as const;
      const race = await Promise.all([db.apply(id, cmd), db.apply(id, cmd)]);
      expect(race.filter((a) => a.event)).toHaveLength(1);
      const paid = (await read()).player!;
      expect(paid.coins).toBe(106);
      expect(paid.retailRecord?.exit).toMatchObject({
        pay: 6,
        room: 1,
        balance: 6,
        change: 0,
      });
      expect(paid.shift).toBeUndefined();
      expect(await cash()).toBe(288);
      const worker = async () =>
        (
          await pool.query(
            "select member from city_clones where home=$1 and room=1",
            [road],
          )
        ).rows[0].member;
      expect((await worker()).cash).toBe(0);
      vi.setSystemTime(s.ends);
      await Promise.all([db.advance(s.ends), db.advance(s.ends)]);
      expect(await worker()).toMatchObject({ cash: 6, covers: 1 });
      await send({ type: "team", action: "invite", name: "Mika", look: 0 });
      const trained = await send({ type: "team", action: "train" });
      vi.setSystemTime(trained.member!.trainedAt!);
      const assign = {
        type: "team",
        action: "assign",
        job: "pack",
        food: "oats",
        rent: true,
        delay: 30,
      } as const;
      const d = (await send(assign)).member!.duty!;
      const cancelled = await send({
        type: "release",
        clone: true,
        id: d.shift.id,
        mode: "cancel",
      });
      expect(cancelled.coins).toBe(106);
      expect(cancelled.pantry?.oats).toBe(2);
      expect(cancelled.member?.diary?.satiety).toBe(70);
      expect(cancelled.member?.diary?.lunch).toBeUndefined();
      expect(await cash()).toBe(288);
      const next = (await send({ ...assign, delay: 0 })).member!.duty!.shift;
      vi.setSystemTime(next.started + 7500);
      await pool.query("update city_clones set due=$2 where home=$1", [
        road,
        next.ends - 1,
      ]);
      const failed = await send({
        type: "release",
        clone: true,
        id: next.id,
        mode: "handoff",
      });
      expect(failed.noCover).toBe(next.id);
      expect(failed.member?.duty).toBeDefined();
      const quit = await send({
        type: "release",
        clone: true,
        id: next.id,
        mode: "leave",
      });
      expect(quit.coins).toBe(108);
      expect(quit.member?.experience).toBe(0);
      expect(quit.member?.retailRecord?.exit).toMatchObject({
        pay: 5,
        change: -2,
        penalty: 1,
      });
      expect(await cash()).toBe(283);
      expect(
        (
          await send({
            type: "release",
            clone: true,
            id: next.id,
            mode: "leave",
          })
        ).coins,
      ).toBe(108);
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  30000,
);
