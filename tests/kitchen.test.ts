import { test, expect, vi } from "vitest";
import { randomUUID, randomInt } from "node:crypto";
import { Pool } from "pg";
import { storage } from "../src/server/storage.js";
import { parseCommand } from "../src/shared/world.js";
import { type Kitchen, menu, meals, packing } from "../src/shared/kitchen.js";
import { supply, prices } from "../src/shared/market.js";
import { today } from "../src/shared/street.js";
test("kitchen rejects prices, malformed recipes and invalid job ids", () => {
  const cmd = { type: "kitchen", action: "cook", value: 0, revision: 1 };
  expect(parseCommand(JSON.stringify(cmd))).toEqual(cmd);
  for (const patch of [
    { value: -1 },
    { value: 2 },
    { value: "0" },
    { action: "join" },
    { action: "pay" },
    { cash: 20 },
    { ends: 0 },
    { action: "fund", value: 1 },
  ])
    expect(parseCommand(JSON.stringify({ ...cmd, ...patch }))).toBeNull();
});
test("wholesale covers wages and inputs and stays below retail", () => {
  for (const meal of meals) {
    const r = menu[meal];
    expect(r.revenue).toBeGreaterThan(r.materials + packing.wage);
    expect(r.revenue).toBeLessThan(prices[meal] * r.quantity);
  }
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "one kitchen hire, reserved wages, offline completion, one delivery and real retail stock",
  async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(1750000000000);
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      road = randomInt(1000000, 100000000);
    const [a, b, c] = [randomUUID(), randomUUID(), randomUUID()];
    const rev = async (id: string) => (await db.read(id))!.revision;
    const act = async (
      id: string,
      action: Kitchen["action"],
      value = 0,
      revision?: number,
    ) =>
      (
        await db.apply(id, {
          type: "kitchen",
          action,
          value,
          revision: revision ?? (await rev(id)),
        })
      ).state.player!;
    try {
      await db.migrate();
      for (const id of [a, b, c]) {
        await db.create(id);
        await db.customize(id, "Test", 0);
        expect((await act(id, "fund")).coins).toBeUndefined();
        const p = (await db.read(id))!.player!;
        await pool.query("UPDATE rooms SET player=$2 WHERE owner_hash=$1", [
          id,
          {
            ...p,
            x: -4,
            z: -4,
            hall: { floor: 0, x: 0, z: 0 },
            visiting: road,
          },
        ]);
      }
      const first = await act(a, "fund");
      expect(first.coins).toBe(70);
      expect(first.counter?.company?.cash).toBe(30);
      await act(a, "hire", 1);
      expect((await act(a, "withdraw")).coins).toBe(70);
      const ticket = (await act(b, "view")).counter!.offers[0].id;
      expect((await act(a, "join", ticket)).shift).toBeUndefined();
      const results = await Promise.all(
        [b, c].map((id) => act(id, "join", ticket)),
      );
      expect(results.filter((p) => p.shift)).toHaveLength(1);
      const winner = results[0].shift ? b : c;
      const shift = results.find((p) => p.shift)!.shift!;
      const status = (await act(a, "deliver")).counter!;
      expect(status.company?.cash).toBe(2);
      expect(status.company?.completed).toBe(0);
      expect(status.fund).toBe(260);
      expect(status.left.fish).toBe(1);
      vi.setSystemTime(shift.ends + 1);
      const revision = await rev(a);
      await Promise.all([1, 2].map(() => act(a, "deliver", 0, revision)));
      const paid = await act(a, "deliver");
      expect(paid.counter?.company).toMatchObject({
        completed: 1,
        cash: 42,
        profit: 12,
        batch: null,
      });
      expect((await act(a, "withdraw")).coins).toBe(112);
      expect((await act(a, "withdraw")).coins).toBe(112);
      const finish = {
        type: "finishShift" as const,
        id: shift.id,
        revision: await rev(winner),
      };
      await db.apply(winner, finish);
      expect((await db.apply(winner, finish)).state.player!.coins).toBe(112);
      const sale = await db.apply(winner, {
        type: "buy",
        items: ["fish"],
        road,
        day: today(Date.now()),
        revision: await rev(winner),
      });
      expect(sale.state.player?.quote?.stock.fish).toBe(supply.fish + 2);
      expect((await act(a, "cook", 1)).shift).toBeUndefined();
      await act(a, "fund");
      await pool.query("UPDATE markets SET payroll=-till WHERE road=$1", [
        road,
      ]);
      expect((await act(a, "cook", 1)).shift).toBeUndefined();
      expect((await act(a, "view")).counter?.company?.cash).toBe(30);
      await pool.query("UPDATE markets SET payroll=300 WHERE road=$1", [road]);
      await act(b, "fund");
      await act(b, "hire", 1);
      const old = (await act(a, "view")).counter!.offers[0].id;
      await act(b, "cancel");
      expect((await act(a, "join", old)).shift).toBeUndefined();
      const last = await Promise.all([a, b].map((id) => act(id, "cook", 1)));
      expect(last.filter((p) => p.shift)).toHaveLength(1);
      const waiting = last[0].shift ? b : a;
      const remaining = (await act(waiting, "view")).counter!;
      expect(remaining.left.fish).toBe(0);
      expect(remaining.company?.cash).toBe(30);
      vi.setSystemTime(shift.ends + 24 * 60 * 1000);
      expect((await act(waiting, "view")).counter?.left.fish).toBe(2);
      const cooking = waiting === a ? b : a;
      await db.apply(cooking, {
        type: "finishShift",
        id: last.find((p) => p.shift)!.shift!.id,
        revision: await rev(cooking),
      });
      expect((await act(cooking, "view")).counter?.company?.batch?.meal).toBe(
        "fish",
      );
      expect((await act(cooking, "deliver")).counter?.notice).toBe("delivered");
      const fresh = await db.apply(waiting, {
        type: "browse",
        revision: await rev(waiting),
      });
      expect(fresh.state.player?.quote?.stock.fish).toBe(supply.fish + 3);
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  25000,
);
