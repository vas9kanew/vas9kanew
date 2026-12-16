import { test, expect, vi } from "vitest";
import { Pool } from "pg";
import { randomUUID, randomInt } from "node:crypto";
import { storage } from "../src/server/storage.js";
import { parseCommand } from "../src/shared/world.js";
import type { Freight } from "../src/shared/freight.js";
import type { TeamCommand } from "../src/shared/team.js";
import { pantry } from "../src/shared/market.js";
import { spawn } from "../src/shared/layout.js";
import { replenish } from "../src/server/stock.js";
import { market } from "../src/shared/street.js";
const work = {
  type: "freight",
  action: "produce",
  goods: "salt",
  clone: false,
} as const;
test("machines take only a recipe and operator, never client output or wages", () => {
  const c = { ...work, revision: 1 };
  expect(parseCommand(JSON.stringify(c))).toEqual(c);
  for (const patch of [
    { goods: "x" },
    { goods: "__proto__" },
    { clone: 1 },
    { qty: 100 },
    { wage: 300 },
    { end: 1 },
  ])
    expect(parseCommand(JSON.stringify({ ...c, ...patch }))).toBeNull();
});
test("midnight preserves depleted local staples as well as manufactured food", () => {
  const stock = { ...pantry(spawn), soup: 4, chocolate: 2, latte: 3, oats: 0 };
  expect(replenish(stock)).toMatchObject({
    oats: 0,
    berries: stock.berries,
    vegetables: stock.vegetables,
    soup: 4,
    chocolate: 2,
    latte: 3,
  });
  expect(pantry(spawn).soup).toBe(0);
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "one machine, paid work, real handoff, shortage, stock rollover, sale and clone jobs",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url });
    const ids = [randomUUID(), randomUUID()],
      hub = randomInt(110000, 140000) * 3,
      road = hub - 2,
      day = 980000;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(day * 1440000 + 1000);
    const read = async (i: number) => (await db.read(ids[i]))!;
    const cmd = async (i: number, c: Freight | TeamCommand) =>
      (await db.apply(ids[i], { ...c, revision: (await read(i)).revision }))
        .state.player!;
    const view = async (i = 0) =>
      (await cmd(i, { type: "freight", action: "view" })).depot!.plants!;
    const tick = async (t: number) => {
      vi.setSystemTime(t);
      await Promise.all([db.advance(t), db.advance(t)]);
    };
    try {
      await db.migrate();
      for (const [i, id] of ids.entries()) {
        await db.create(id);
        await db.customize(id, "Test", 0);
        await pool.query(
          "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
          [id, { studioUnit: road * 16, coins: 100 }],
        );
      }
      const ticket = (await view())[0].request;
      expect(ticket).toBeGreaterThan(0);
      expect((await view(1))[0].request).toBe(ticket);
      expect((await cmd(0, work)).production).toBeUndefined();
      const imported = await cmd(0, {
        type: "freight",
        action: "order",
        qty: 1,
        goods: "salt",
        day,
        hub,
      });
      const load = imported.depot!.loads[0];
      vi.setSystemTime(load.due);
      await cmd(0, { type: "freight", action: "sell", id: load.id });
      const run = await cmd(1, {
        type: "freight",
        action: "dispatch",
        id: load.id,
        clone: false,
      });
      await tick(run.haul!.end);
      expect((await view())[0]).toMatchObject({ raw: 1, request: null });
      const race = await Promise.all([cmd(0, work), cmd(1, work)]);
      expect(race.filter((p) => p.production)).toHaveLength(1);
      const winner = race[0].production ? 0 : 1,
        batch = race[winner].production!,
        balance = race[winner].coins!;
      const before = (await view())[0];
      expect(before.raw).toBe(0);
      expect(before.request).toBeGreaterThan(ticket!);
      await tick(batch.end - 1);
      expect((await view())[0].stock).toBe(0);
      await tick(batch.end);
      await tick(batch.end + 1);
      expect((await read(winner)).player?.coins).toBe(balance + 14);
      expect((await view())[0]).toMatchObject({ stock: 5, fund: 286 });
      vi.setSystemTime((day + 1) * 1440000 + 1000);
      await pool.query(
        "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
        [ids[0], { hall: { floor: 0 }, x: market, z: -4 }],
      );
      const buy = await db.apply(ids[0], {
        type: "buy",
        items: ["soup"],
        road,
        day: day + 1,
        revision: (await read(0)).revision,
      });
      expect(buy.state.player?.gear?.cooler).toContain("soup");
      const sale = (
        await pool.query("SELECT basis,retail FROM markets WHERE road=$1", [
          road,
        ])
      ).rows[0];
      expect(Number(sale.basis)).toBe(2800);
      expect(sale.retail.items.soup.cost).toBe(700);
      expect((await view())[0].stock).toBe(4);
      await pool.query(
        "UPDATE plant_stock SET qty=2,request=NULL WHERE road=$1",
        [hub - 1],
      );
      await cmd(0, { type: "team", action: "invite", name: "Leo", look: 0 });
      const trainee = await cmd(0, { type: "team", action: "train" });
      const cocoa = { ...work, goods: "cocoa", clone: true } as const;
      expect((await cmd(0, cocoa)).production).toBeUndefined();
      vi.setSystemTime(trainee.member!.trainedAt!);
      const delegated = await cmd(0, cocoa);
      expect(delegated.production?.clone).toBe(true);
      expect(
        (await cmd(1, { ...cocoa, clone: false })).production,
      ).toBeUndefined();
      await tick(delegated.production!.end);
      expect((await view())[1]).toMatchObject({ stock: 4, raw: 1 });
      await pool.query("UPDATE markets SET payroll=-till WHERE road=$1", [
        hub - 1,
      ]);
      expect(
        (await cmd(1, { ...cocoa, clone: false })).production,
      ).toBeUndefined();
      expect((await view())[1].raw).toBe(1);
      await pool.query(
        "UPDATE plant_stock SET qty=1,request=NULL WHERE road=$1",
        [hub],
      );
      await cmd(0, { type: "team", action: "automatic", enabled: true });
      await tick(Date.now());
      const auto = (await read(0)).player!;
      expect(auto.production?.goods).toBe("coffee");
      await cmd(0, { type: "team", action: "automatic", enabled: false });
      await tick(auto.production!.end);
      expect((await view())[2]).toMatchObject({ stock: 6, raw: 0 });
      expect((await read(0)).player!.member?.earned).toBe(36);
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  30000,
);
