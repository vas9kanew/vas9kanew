import { concurrentTick } from "./tick.js";
import { test, expect, vi } from "vitest";
import { Pool } from "pg";
import { randomUUID, randomInt } from "node:crypto";
import { storage } from "../src/server/storage.js";
import { market } from "../src/shared/street.js";
import {
  chooseMeal,
  currentDay,
  emptyDay,
  rates,
} from "../src/shared/demand.js";
import { prices, supply, type Trade } from "../src/shared/market.js";

test("local price pressure expires and ledger keeps just yesterday", () => {
  const stock = { ...supply, oats: 30, soup: 1 };
  const d = emptyDay(1);
  d.items.soup = { sold: 1, missed: 0, cost: 700, income: 8 };
  expect(rates(stock, d)).toMatchObject({ soup: 8, oats: 4 });
  d.items.soup.missed++;
  expect(rates(stock, d).soup).toBe(9);
  const next = currentDay(d, 2);
  expect(next.previous).toEqual(d);
  expect(rates(stock, next).soup).toBe(8);
  expect(currentDay(next, 3).previous).toEqual(emptyDay(2));
  expect(currentDay(d, 4).previous).toBeUndefined();
});
test("rent, variety, local options and unavailable favorites", () => {
  const stock = { ...supply, soup: 5 };
  const first = chooseMeal(0, 18, 1, stock, prices, 1);
  expect(first.meal).toBe("omelette");
  expect(chooseMeal(0, 18, 2, stock, prices, 1, first).meal).not.toBe(
    first.meal,
  );
  expect(chooseMeal(0, 6, 1, stock, prices, 1)).toMatchObject({
    budget: 3,
    price: 0,
    meal: undefined,
  });
  expect(chooseMeal(4, 18, 1, stock, prices, 1).meal).toBe("soup");
  const sub = chooseMeal(0, 18, 1, { ...stock, omelette: 0 }, prices, 1);
  expect(sub.wanted).toBe(first.meal);
  expect(sub.meal).toBeTruthy();
  expect(sub.meal).not.toBe(sub.wanted);
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "reconfirm changed prices and account for one resident substitution under concurrent ticks",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url });
    const ids = [randomUUID(), randomUUID()],
      road = randomInt(140000, 180000) * 3 + 1,
      day = 950000;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(day * 1440000 + 1000);
    const cmd = async (i: number, c: Trade | { type: "census" }) =>
      (
        await db.apply(ids[i], {
          ...c,
          revision: (await db.read(ids[i]))!.revision,
        })
      ).state.player!;
    try {
      await db.migrate();
      for (const id of ids) {
        await db.create(id);
        await db.customize(id, "Test", 0);
        await pool.query(
          "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
          [
            id,
            {
              studioUnit: road * 16,
              coins: 100,
              hall: { floor: 0 },
              x: market,
              z: -4,
            },
          ],
        );
      }
      const census = { type: "census" } as const;
      expect((await cmd(0, census)).citizens).toHaveLength(8);
      const saved = (await db.read(ids[0]))!.player!;
      expect(saved.retail).toBeUndefined();
      expect(saved.citizens).toBeUndefined();
      // A display-only request must not wait on an open checkout.
      const writer = await pool.connect();
      try {
        await writer.query("BEGIN");
        await writer.query(
          "UPDATE markets SET stock=jsonb_set(stock,'{soup}','4') WHERE road=$1",
          [road],
        );
        expect((await cmd(1, { type: "browse" })).quote?.stock.soup).toBe(0);
        expect((await cmd(1, census)).retail?.stock.soup).toBe(0);
      } finally {
        await writer.query("ROLLBACK");
        writer.release();
      }
      await pool.query(
        "UPDATE markets SET stock=jsonb_set(stock,'{soup}','3'),basis=2100 WHERE road=$1",
        [road],
      );
      await Promise.all(ids.map((_, i) => cmd(i, { type: "browse" })));
      const buy: Trade = { type: "buy", items: ["soup"], road, day };
      expect((await cmd(0, { ...buy, items: ["soup", "soup"] })).coins).toBe(
        84,
      );
      expect(await cmd(1, buy)).toMatchObject({
        coins: 100,
        quote: { result: "price", rates: { soup: 9 } },
      });
      expect((await cmd(1, buy)).coins).toBe(91);
      await pool.query(
        "UPDATE markets SET stock=jsonb_set(stock,'{omelette}','0') WHERE road=$1",
        [road],
      );
      await pool.query(
        "UPDATE city_clones SET action='purchase',due=$1 WHERE home=$2 AND room=1",
        [Date.now(), road],
      );
      await concurrentTick(db, Date.now());
      const p = await cmd(0, census);
      const ledger = p.retail!.ledger;
      expect(ledger).toMatchObject({
        players: 3,
        residents: 1,
        items: {
          soup: { sold: 3, income: 25, cost: 2100 },
          omelette: { missed: 1 },
        },
      });
      const citizen = p.citizens![0];
      expect(citizen.decision?.wanted).toBe("omelette");
      expect(citizen.cash).toBe(18 - citizen.decision!.price);
      const row = (
        await pool.query("SELECT basis,till FROM markets WHERE road=$1", [road])
      ).rows[0];
      expect(Number(row.basis)).toBe(0);
      expect(Number(row.till)).toBe(25 + citizen.decision!.price);
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  30000,
);
