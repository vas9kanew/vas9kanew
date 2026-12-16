import { test, expect, vi } from "vitest";
import { Pool } from "pg";
import { randomUUID, randomInt } from "node:crypto";
import { storage } from "../src/server/storage.js";
import { parseCommand } from "../src/shared/world.js";
import type { Freight } from "../src/shared/freight.js";

const order = {
  type: "freight",
  action: "order",
  day: 1234567,
  goods: "coffee",
  qty: 2,
  hub: 3,
} as const;
test("freight only accepts whole available packs and server prices", () => {
  const cmd = { ...order, revision: 1 };
  expect(parseCommand(JSON.stringify(cmd))).toEqual(cmd);
  for (const item of [
    { goods: "constructor" },
    { goods: "__proto__" },
    { qty: 3 },
    { qty: 1.5 },
    { qty: 0 },
    { qty: "2" },
    { paid: 0 },
    { bid: 50 },
    { due: 1 },
  ]) {
    expect(parseCommand(JSON.stringify({ ...cmd, ...item }))).toBeNull();
  }
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "shared freight, rack capacity, midnight, ownership and exactly one payout",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url });
    const hub = randomInt(10000, 50000) * 3;
    const id = [randomUUID(), randomUUID(), randomUUID()];
    let now = (order.day + 1) * 1440000 - 30000;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    const read = async (i: number) => (await db.read(id[i]))!;
    const send = async (i: number, c: Freight, rev?: number) =>
      (
        await db.apply(id[i], {
          ...c,
          revision: rev ?? (await read(i)).revision,
        })
      ).state.player!;
    const buy = { ...order, hub };
    try {
      await db.migrate();
      for (const [i, u] of id.entries()) {
        await db.create(u);
        await db.customize(u, "Test", 1);
        await pool.query(
          "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
          [u, { studioUnit: (hub - i) * 16, coins: i === 2 ? 1 : 100 }],
        );
      }
      expect((await send(2, buy)).depot?.notice).toBe("funds");
      expect((await send(0, { ...buy, hub: 3 })).depot?.notice).toBe("expired");
      const first = await send(0, buy);
      expect(first.coins).toBe(58);
      expect(first.depot?.remaining.coffee).toBe(4);
      const load = first.depot!.loads[0],
        sell = { type: "freight", action: "sell", id: load.id } as const;
      expect((await send(0, sell)).depot?.notice).toBe("wait");
      expect((await send(1, buy)).depot?.remaining.coffee).toBe(2);
      const race = await Promise.all([send(0, buy), send(1, buy)]);
      expect(race.map((r) => r.depot?.notice).sort()).toEqual([
        "sent",
        "soldout",
      ]);
      const winner = race.findIndex((r) => r.depot?.notice === "sent");
      expect(
        (await send(winner, { ...buy, goods: "salt" })).depot?.notice,
      ).toBe("full");
      const before = race[0].coins!;
      now += 60000;
      vi.setSystemTime(now);
      const stale = await send(0, buy);
      expect(stale.depot?.notice).toBe("expired");
      expect(stale.depot?.remaining.coffee).toBe(6);
      expect(stale.depot?.loads[0].id).toBe(load.id);
      expect((await send(1, sell)).depot?.notice).toBe("expired");
      const revision = (await read(0)).revision;
      await Promise.all([send(0, sell, revision), send(0, sell, revision)]);
      expect((await send(0, sell)).coins).toBe(before + 60);
      expect((await read(0)).player?.depot?.last?.id).toBe(load.id);
      const salt = { ...buy, goods: "salt", day: buy.day + 1 } as const;
      for (let i = 0; i < 3; i++) {
        const booked = await send(0, salt);
        expect(booked.depot?.notice).toBe("sent");
        const item = booked.depot!.loads.find((x) => x.goods === "salt")!;
        vi.setSystemTime(item.due);
        await send(0, { ...sell, id: item.id });
      }
      expect((await send(0, salt)).depot?.notice).toBe("limit");
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  30000,
);
