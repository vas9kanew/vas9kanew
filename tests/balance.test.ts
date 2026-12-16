import { test, expect, vi } from "vitest";
import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import { storage } from "../src/server/storage.js";
import { parseCommand } from "../src/shared/world.js";
import { supply, prices } from "../src/shared/market.js";
import {
  amounts,
  interval,
  capacity,
  staples,
  simulate,
  regulate,
  type Funds,
  windowSize,
} from "../src/shared/balance/policy.js";
import type { Intent } from "../src/shared/layout.js";

const group = (): Funds => ({
  areas: [1, 2, 3].map((road) => ({
    road,
    price: amounts((k) => prices[k]),
    money: 300,
    stock: amounts((k) => supply[k]),
  })),
  turn: 0,
  cash: 300,
  reserve: amounts(),
});
test("planner commands only request data; the simulation cannot mutate the city", () => {
  const c = { type: "balance", revision: 0 };
  expect(parseCommand(JSON.stringify(c))).toEqual(c);
  for (const extra of [
    { road: 2 },
    { cash: 100 },
    { release: 1 },
    { item: "oats" },
    { reserve: {} },
    { type: "regulate" },
  ])
    expect(parseCommand(JSON.stringify({ ...c, ...extra }))).toBeNull();
  const f = group();
  f.reserve.oats = 6;
  const copy = structuredClone(f);
  expect(simulate(f, 1, "oats", 20)).toMatchObject({
    left: 4,
    aid: 4,
    stock: 8,
    missing: 0,
  });
  expect(simulate(f, 1, "oats", 40)).toMatchObject({
    left: 0,
    aid: 4,
    stock: 4,
    pending: 16,
    missing: 12,
  });
  expect(f).toEqual(copy);
});
test("one scarce portion rotates across tied districts, with no spending during a shortage", () => {
  for (let turn = 0; turn < 3; turn++) {
    const f = group();
    f.cash = 0;
    f.turn = turn;
    f.reserve.oats = 1;
    for (const a of f.areas) a.stock.oats = 0;
    const next = regulate(f);
    expect(next.moves).toEqual([
      { kind: "release", item: "oats", qty: 1, cost: 0, road: turn + 1 },
    ]);
    expect(regulate(next).moves).toEqual([]);
  }
});
test("money and quantities balance across 240 simulated reviews, even with depleted budgets", () => {
  let f = group();
  const cash = (s: Funds) => s.cash + s.areas.reduce((v, a) => v + a.money, 0);
  const units = (s: Funds) =>
    amounts((k) => s.reserve[k] + s.areas.reduce((v, a) => v + a.stock[k], 0));
  for (let n = 0; n < 240; n++) {
    const a = f.areas[n % 3],
      k = staples[Math.floor(n / 3) % 3];
    a.stock[k] =
      n % 17 === 0 ? 0 : n % 5 === 0 ? supply[k] + 3 : a.stock[k] + 1;
    const result = regulate(f);
    expect(cash(result)).toBe(cash(f));
    expect(units(result)).toEqual(units(f));
    expect(result.cash).toBeGreaterThanOrEqual(0);
    for (const k of staples) {
      expect(result.reserve[k]).toBeLessThanOrEqual(capacity(k));
      expect(result.reserve[k]).toBeGreaterThanOrEqual(0);
    }
    f = result;
  }
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "20 actual buyers drain a shelf, one release across two schedulers, fair allocation and persisted history",
  async () => {
    // Isolate the global review queue from other integration tests and their clocks.
    const admin = new Pool({ connectionString: url }),
      schema = "reserve_" + randomUUID().replaceAll("-", "");
    await admin.query("CREATE SCHEMA " + schema);
    const isolated = new URL(url!);
    isolated.searchParams.set("options", "-c search_path=" + schema);
    const connectionString = isolated.toString(),
      pool = new Pool({ connectionString }),
      db = storage(connectionString);
    const ids = Array.from({ length: 23 }, () => randomUUID());
    const day = 900000,
      t = day * 1440000 + 10000;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(t);
    const cmd = async (i: number, c: Intent) =>
      (
        await db.apply(ids[i], {
          ...c,
          revision: (await db.read(ids[i]))!.revision,
        })
      ).state.player!;
    const snapshot = async () => (await cmd(0, { type: "balance" })).balance!;
    const buy = (i: number, n = 1) =>
      cmd(i, { type: "buy", day, road: 1, items: Array(n).fill("oats") });
    const review = async (now: number) => {
      vi.setSystemTime(now);
      expect(
        (await Promise.all([db.review(now), db.review(now)])).sort(),
      ).toEqual([false, true]);
    };
    try {
      await db.migrate();
      for (const id of ids) {
        await db.create(id);
        await db.customize(id, "Anna", 1);
      }
      // Rent actually paid by three households. No direct credit to the reserve.
      for (let i = 0; i < 3; i++) {
        const p = await cmd(i + 20, {
          type: "estate",
          action: "move",
          site: 1,
          value: 1103 + 100 * i,
        });
        expect(p.payment!.rent).toBe(18);
      }
      await pool.query(
        "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=ANY($1::text[])",
        [ids.slice(0, 20), { visiting: 1, x: -4, z: -4, hall: { floor: 0 } }],
      );
      const initial = await snapshot();
      expect(initial.cash).toBe(54);
      expect(initial.unpaid).toBe(0);
      await pool.query(
        "UPDATE city_clones SET member=jsonb_set(member,'{unpaid}','true') WHERE home=1 AND room=2",
      );
      expect(await snapshot()).toMatchObject({
        unpaid: 1,
        unpaidByRoad: { 2: 1 },
      });
      expect((await db.read(ids[0]))!.player?.balance).toBeUndefined();
      for (let i = 0; i < 3; i++) {
        await pool.query(
          "UPDATE rooms SET player=jsonb_set(player,'{visiting}',$2::jsonb) WHERE owner_hash=$1",
          [ids[0], JSON.stringify(i + 1)],
        );
        await snapshot();
      }
      await pool.query(
        "UPDATE rooms SET player=jsonb_set(player,'{visiting}','1') WHERE owner_hash=$1",
        [ids[0]],
      );
      for (let i = 0; i < 3; i++) await review(t + interval * i);
      const funded = await snapshot();
      expect(funded.cash + funded.spent).toBe(54);
      expect(funded.areas.reduce((v, a) => v + a.money, 0)).toBe(
        900 + funded.spent,
      );
      expect(funded.reserve.oats).toBeGreaterThanOrEqual(2);
      expect(
        funded.areas.reduce((v, a) => v + a.stock.oats, 0) +
          funded.reserve.oats,
      ).toBe(72);
      const shelf = funded.areas[0].stock.oats;
      expect((await buy(0, shelf - 20)).quote?.result).toBe("sold");
      const start = await snapshot(),
        model = simulate(start, 1, "oats", 20);
      expect(start.areas[0].stock.oats).toBe(20);
      await Promise.all(
        ids.slice(0, 20).map((_, i) => cmd(i, { type: "browse" })),
      );
      const results = await Promise.all(
        ids.slice(0, 20).map(async (_, i) => {
          const p = await buy(i);
          return p.quote?.result === "price" ? buy(i) : p;
        }),
      );
      expect(results.filter((p) => p.quote?.result === "sold")).toHaveLength(
        20,
      );
      expect((await snapshot()).areas[0].stock.oats).toBe(0);
      const at = t + 3 * interval;
      await review(at);
      const released = await snapshot();
      expect(released.areas[0].stock.oats).toBe(model.stock);
      expect(released.reserve.oats).toBe(0);
      expect(released.released).toBe(funded.reserve.oats);
      expect(released.history).toHaveLength(4);
      vi.setSystemTime(at + 1);
      // Concurrent checkout order varies. Read the current prices before
      // testing the per-buyer allowance separately from price reconfirmation.
      await Promise.all([4, 5].map((i) => cmd(i, { type: "browse" })));
      expect((await buy(4, 2)).quote?.result).toBe("limit");
      expect((await buy(4)).quote?.result).toBe("sold");
      expect((await buy(4)).quote?.result).toBe("limit");
      expect((await buy(5)).quote?.result).toBe("sold");
      const restart = storage(connectionString);
      try {
        await restart.migrate();
        expect(await restart.review(at + 2)).toBe(false);
      } finally {
        await restart.close();
      }
      for (let i = 1; i < windowSize + 1; i++) await review(at + interval * i);
      const last = await snapshot();
      expect(last.history).toHaveLength(windowSize);
      expect(last.released).toBe(funded.reserve.oats);
      expect(
        last.sales.oats +
          last.reserve.oats +
          last.areas.reduce((v, a) => v + a.stock.oats, 0),
      ).toBe(72);
      console.log(
        "city run",
        JSON.stringify({
          purchased: funded.reserve,
          spent: funded.spent,
          projected: model.stock,
          actual: released.areas[0].stock.oats,
        }),
      );
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
      await admin.query("DROP SCHEMA " + schema + " CASCADE");
      await admin.end();
    }
  },
  40000,
);

test("a neighbouring seller can rebuild an empty reserve, without instant delivery or double counting", () => {
  const state = group();
  state.areas[0].stock.oats = 0;
  state.cash = 5;
  const purchase = regulate(state);
  expect(purchase.areas[0].stock.oats).toBe(0);
  expect(purchase.reserve.oats).toBe(1);
  expect(purchase.cash).toBe(0);
  const delivery = regulate(purchase);
  expect(delivery.reserve.oats).toBe(0);
  expect(delivery.areas[0].stock.oats).toBe(1);
  expect(regulate(delivery).moves).toEqual([]);
  state.reserve.oats = 4;
  expect(simulate(state, 1, "oats", 8, 8).missing).toBe(7);
});
