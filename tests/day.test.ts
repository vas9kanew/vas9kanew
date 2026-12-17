import { test, expect } from "vitest";
import { Pool } from "pg";
import { randomInt } from "node:crypto";
import {
  dayLength,
  nextWindow,
  budget,
  fullness,
  record,
} from "../src/shared/day.js";
import { parseCommand } from "../src/shared/world.js";
import { cityStep, settleBlock } from "../src/server/citizens.js";
import { storage } from "../src/server/storage.js";
import { supply } from "../src/shared/market.js";
test("no replay or second departure within a window, even after midnight", () => {
  const h = 60000;
  expect(nextWindow(6 * h)).toBe(7 * h);
  expect(nextWindow(11 * h, 7 * h)).toBe(12 * h);
  expect(nextWindow(13 * h, 7 * h)).toBe(13 * h);
  expect(nextWindow(16 * h, 13 * h)).toBe(17 * h);
  expect(nextWindow(21 * h, 17 * h)).toBe(31 * h);
  expect(nextWindow(22 * h)).toBe(31 * h);
  expect(nextWindow(7 * dayLength + 8 * h, 17 * h)).toBe(7 * dayLength + 8 * h);
  const cmd = { type: "team", action: "rhythm", enabled: true, revision: 1 };
  expect(parseCommand(JSON.stringify(cmd))).toEqual(cmd);
  expect(parseCommand(JSON.stringify({ ...cmd, lastStart: 0 }))).toBeNull();
  expect(parseCommand(JSON.stringify({ ...cmd, enabled: "yes" }))).toBeNull();
});
test("missed meals give no satiety and repeated idle ticks do not flood the log", () => {
  const a = record(undefined, { at: 0, kind: "food", delta: 0 });
  expect(record(a, { at: 30000, kind: "food", delta: 0 })).toBe(a);
  expect(fullness(a, dayLength)).toBe(30);
  expect(fullness(a, 3 * dayLength)).toBe(0);
  expect(
    record(a, { at: dayLength, kind: "meal", food: "oats", delta: -5 }).satiety,
  ).toBe(85);
  expect(budget(5, 3, 4)).toEqual({ available: 0, reserve: 7 });
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "seven days without a client, one home retry after empty shelves",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      c = await pool.connect();
    const base = 3 * randomInt(50100, 70100) + 1;
    try {
      await db.migrate();
      await c.query("BEGIN");
      // Keep the scheduler isolated from the due rows of other tests.
      await c.query(
        "CREATE TEMP TABLE city_clones (LIKE public.city_clones INCLUDING ALL) ON COMMIT DROP",
      );
      await settleBlock(c, base, 0);
      const row = async () =>
        (
          await c.query("SELECT * FROM city_clones WHERE home=$1 AND room=2", [
            base,
          ])
        ).rows[0];
      await c.query(
        "UPDATE city_clones SET due=1000,action='purchase' WHERE home=$1 AND room=2",
        [base],
      );
      await c.query("INSERT INTO markets(road,day,stock) VALUES($1,0,$2)", [
        base + 1,
        Object.fromEntries(Object.keys(supply).map((id) => [id, 0])),
      ]);
      await cityStep(c, 1000);
      const missed = await row();
      expect(missed.action).toBe("supper");
      expect(missed.member.purchases).toBe(0);
      expect(missed.member.diary.notes[0].kind).toBe("empty");
      const due = Number(missed.due);
      async function drain(end: number) {
        for (let count = 0; count < 600; count++) {
          const t = Number(
            (await c.query("select min(due) as t from city_clones")).rows[0].t,
          );
          if (t > end) return;
          expect(await cityStep(c, t)).toBe(true);
        }
        throw Error("Non advancing queue");
      }
      await drain(due);
      const bought = await row();
      expect(bought.member.purchases).toBe(1);
      expect(bought.member.diary.notes[0]).toMatchObject({
        kind: "meal",
        road: base,
      });
      expect(bought.member.cash).toBeGreaterThanOrEqual(7);
      await drain(7 * dayLength);
      const residents = (
        await c.query("SELECT member FROM city_clones")
      ).rows.map((r) => r.member);
      expect(residents).toHaveLength(24);
      // Evening shifts cross midnight. Drain their actual paydays before counting completed contracts.
      expect(residents.filter((m) => m.reserved === 12)).toHaveLength(6);
      await drain(7 * dayLength + 300000);
      const closed = await c.query(
        "SELECT sum((member->>'experience')::int)::int AS total FROM city_clones",
      );
      expect(closed.rows[0].total).toBe(168);
      for (const m of residents) {
        expect(m.cash).toBeGreaterThanOrEqual(0);
        expect(m.cash).toBe(18 + m.earned - (m.spent ?? 0));
        expect(m.diary.notes.length).toBeLessThanOrEqual(6);
        expect(m.units).toBe(m.experience * 2);
      }
      expect(
        residents.every((m) => fullness(m.diary, 7 * dayLength) >= 45),
      ).toBe(true);
      expect(residents.reduce((v, m) => v + m.experience, 0)).toBe(162);
      console.log("7 days", {
        shifts: residents.reduce((v, m) => v + m.experience, 0),
        purchases: residents.reduce((v, m) => v + m.purchases, 0),
        hungry: residents.filter((m) => fullness(m.diary, 7 * dayLength) < 45)
          .length,
        unpaid: residents.filter((m) => m.unpaid).length,
      });
    } finally {
      await c.query("ROLLBACK");
      c.release();
      await pool.end();
      await db.close();
    }
  },
  30000,
);

test.skipIf(!url)(
  "scheduled companion sleeps, takes one job per slot and keeps the diary across reconnects",
  async () => {
    const { vi } = await import("vitest");
    const { randomUUID } = await import("node:crypto");
    const { doneAt } = await import("../src/shared/team.js");
    const { concurrentTick } = await import("./tick.js");
    const owner = randomUUID(),
      db = storage(url!),
      pool = new Pool({ connectionString: url });
    const midnight = dayLength * 1300;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(midnight + 60000);
    try {
      await db.migrate();
      await db.create(owner);
      await db.customize(owner, "Mila", 0);
      await pool.query(
        "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
        [owner, { studioUnit: 16 * randomInt(800001, 850000) }],
      );
      const read = async () => (await db.read(owner))!;
      const set = async (cmd: import("../src/shared/team.js").TeamCommand) =>
        (await db.apply(owner, { ...cmd, revision: (await read()).revision }))
          .state.player!.member!;
      await set({ type: "team", action: "invite", name: "Mika", look: 0 });
      await set({ type: "team", action: "rhythm", enabled: true });
      const start = await set({
        type: "team",
        action: "automatic",
        enabled: true,
      });
      const tick = async (t: number) => {
        vi.setSystemTime(t);
        await concurrentTick(db, t);
        return (await read()).player!.member!;
      };
      const morning = midnight + 420000;
      expect((await tick(start.trainedAt!)).auto?.next).toBe(morning);
      const duty = (await tick(morning)).duty!;
      const paid = await tick(doneAt(duty));
      expect(paid.earned).toBe(12);
      expect(paid.diary?.notes.map((n) => n.kind)).toEqual(["wage", "shift"]);
      const waiting = await tick(doneAt(duty) + 10000);
      expect(waiting.auto?.next).toBe(midnight + 720000);
      await set({ type: "team", action: "automatic", enabled: false });
      await set({ type: "team", action: "automatic", enabled: true });
      const again = await tick(midnight + 600000);
      expect(again.duty).toBeUndefined();
      expect(again.earned).toBe(12);
      const road = duty.shift.road,
        other = road % 3 === 0 ? road - 1 : road + 1;
      await pool.query("UPDATE markets SET payroll=-till WHERE road=$1", [
        road,
      ]);
      await pool.query(
        "INSERT INTO markets(road,day,stock) VALUES($1,1300,$2)",
        [other, supply],
      );
      const away = await tick(midnight + 720000);
      expect(away.daily?.count).toBe(2);
      expect(away.duty?.shift.road).toBe(other);
      expect(away.duty?.walk).toBe(14000);
      expect((await read()).player?.visiting).toBeUndefined();
      expect((await tick(doneAt(away.duty!))).earned).toBe(24);
      await set({ type: "team", action: "automatic", enabled: false });
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  30000,
);
