import { test, expect, vi } from "vitest";
import { randomUUID, randomInt } from "node:crypto";
import { Pool } from "pg";
import { storage } from "../src/server/storage.js";
import {
  crowd,
  residents,
  outsideResident,
  workplace,
} from "../src/shared/residents.js";
import { doneAt, type TeamCommand } from "../src/shared/team.js";
import { parseCommand } from "../src/shared/world.js";
import { products, supply } from "../src/shared/market.js";
import { nextEvent } from "../src/server/citizens.js";
test("passengers board during dwell and reappear only at their workplace", () => {
  const seen = new Set<string>();
  for (let s = 0; s < 1440; s++) {
    const t = s * 1000;
    const leo = residents(1, t)[1];
    const visible = [1, 2, 3]
      .flatMap((r) => crowd(r, t))
      .filter((n) => n.home === 1 && n.room === 2 && outsideResident(n));
    expect(visible.length).toBe(outsideResident(leo) ? 1 : 0);
    if (leo.activity === "bus" && !seen.has("bus")) expect(s % 18).toBe(4);
    if (leo.activity === "craft") expect(leo.road).toBe(workplace(1, 1));
    seen.add(leo.activity);
  }
  for (const x of ["bus", "wait", "buy", "craft", "stroll", "sleep"])
    expect(seen.has(x)).toBe(true);
  const traffic = (hour: number) =>
    crowd(1, hour * 60000).filter(outsideResident).length;
  expect(traffic(9)).toBeGreaterThan(traffic(3));
  expect(traffic(18)).toBeGreaterThan(traffic(3));
});
test("automation accepts only a boolean and no custom costs", () => {
  const a = { type: "team", action: "automatic", enabled: true, revision: 0 };
  expect(parseCommand(JSON.stringify(a))).toEqual(a);
  expect(parseCommand(JSON.stringify({ ...a, enabled: 1 }))).toBeNull();
  expect(parseCommand(JSON.stringify({ ...a, cost: 0 }))).toBeNull();
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "offline worker trains, shops, earns once, gets promoted, rests and can be paused",
  async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(1440000 * 1000000 + 1000);
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      id = randomUUID(),
      road = randomInt(1000000, 5000000);
    const read = async () => (await db.read(id))!;
    async function send(c: TeamCommand) {
      const s = await read();
      return (await db.apply(id, { ...c, revision: s.revision })).state.player!;
    }
    try {
      await db.migrate();
      await db.create(id);
      await db.customize(id, "Test", 0);
      await pool.query(
        "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
        [
          id,
          {
            studioUnit: road * 16,
            pantry: Object.fromEntries(products.map((x) => [x, 0])),
          },
        ],
      );
      await send({ type: "team", action: "invite", name: "Mika", look: 0 });
      const p = await send({
        type: "team",
        action: "automatic",
        enabled: true,
      });
      let now = p.member!.trainedAt!;
      const tick = async () => {
        vi.setSystemTime(now);
        await Promise.all([db.advance(now), db.advance(now)]);
        return (await read()).player!;
      };
      for (let i = 0; i < 3; i++) {
        const active = await tick();
        const d = active.member!.duty!;
        expect(d.shift.role).toBe(i === 2 ? "till" : "pack");
        expect(d.food).toBe("oats");
        now = doneAt(d);
        const paid = await tick();
        expect(paid.member?.experience).toBe(i + 1);
        now += 10000;
      }
      const sleeping = await tick();
      expect(sleeping.member?.auto?.reason).toBe("sleep");
      expect(sleeping.coins).toBe(100 + 12 + 12 + 22 - 3 * 8);
      expect(sleeping.member?.spent).toBe(24);
      const market = (
        await pool.query("SELECT stock,till FROM markets WHERE road=$1", [road])
      ).rows[0];
      expect(market.stock.oats).toBe(supply.oats - 3);
      expect(Number(market.till)).toBe(15);
      await send({ type: "team", action: "automatic", enabled: false });
      now += 1440000;
      expect((await tick()).member?.duty).toBeUndefined();
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  30000,
);
test.skipIf(!url)(
  "a city room has exactly one resident and the shift and purchase affect shared stock once",
  async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(1440000 * 1000001 + 1000);
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      id = randomUUID(),
      road = 3 * randomInt(1000000, 3000000) + 1;
    try {
      await db.migrate();
      await db.create(id);
      await db.customize(id, "Test", 1);
      await pool.query(
        "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
        [id, { studioUnit: road * 16 }],
      );
      const report = async () =>
        (
          await db.apply(id, {
            type: "census",
            revision: (await db.read(id))!.revision,
          })
        ).state.player!.citizens!;
      expect((await report()).length).toBe(8);
      await report();
      const t = Date.now();
      await pool.query(
        "UPDATE city_clones SET due=$1,action='finish' WHERE home=$2 AND room=1",
        [t, road],
      );
      await Promise.all([db.advance(t), db.advance(t)]);
      expect((await report())[0]).toMatchObject({ shifts: 1, units: 2 });
      await pool.query(
        "UPDATE city_clones SET due=$1,action='purchase' WHERE home=$2 AND room=1",
        [t, road],
      );
      await db.advance(t);
      expect((await report())[0]).toMatchObject({
        shifts: 1,
        units: 2,
        purchases: 1,
        meal: "omelette",
      });
      const row = (
        await pool.query(
          "SELECT stock,payroll+till AS fund FROM markets WHERE road=$1",
          [road],
        )
      ).rows[0];
      expect(row.stock.oats).toBe(supply.oats + 2);
      expect(row.stock.omelette).toBe(supply.omelette - 1);
      expect(Number(row.fund)).toBe(300);
      expect(nextEvent(road, 0, t).due).toBeGreaterThan(t);
      await pool.query("UPDATE markets SET payroll=-till WHERE road=$1", [
        road,
      ]);
      await pool.query(
        "UPDATE city_clones SET due=$1,action='finish' WHERE home=$2 AND room=1",
        [t, road],
      );
      await db.advance(t);
      expect((await report())[0]).toMatchObject({
        cash: 18,
        shifts: 1,
        units: 2,
        unpaid: true,
      });
      expect(
        (await pool.query("SELECT stock FROM markets WHERE road=$1", [road]))
          .rows[0].stock,
      ).toEqual(row.stock);
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  20000,
);

test.skipIf(!url)(
  "a full city tick requests another batch, without duplicate wages",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url });
    // Use the earliest simulated day in the suite to isolate the due queue.
    const marker = randomUUID(),
      base = randomInt(650001, 690000),
      now = 100000;
    try {
      await db.migrate();
      await pool.query(
        `INSERT INTO city_clones(home,room,work,member,action,due)
 SELECT $1::int+n,1,$1::int+n,'{"experience":0,"earned":0,"cash":18,"units":0}'::jsonb||jsonb_build_object('testMarker',$3::text),'finish',$2
 FROM generate_series(0,39) n`,
        [base, now, marker],
      );
      expect((await db.advance(now)).full).toBe(true);
      expect((await db.advance(now)).full).toBe(false);
      const result = await pool.query(
        "SELECT count(*)::int AS n FROM city_clones WHERE home BETWEEN $1 AND $2 AND member->>'experience'='1' AND due>$3",
        [base, base + 39, now],
      );
      expect(result.rows[0].n).toBe(40);
    } finally {
      await pool.query(
        "DELETE FROM city_clones WHERE home BETWEEN $1 AND $2 AND room=1 AND member->>'testMarker'=$3",
        [base, base + 39, marker],
      );
      await db.close();
      await pool.end();
    }
  },
  20000,
);
