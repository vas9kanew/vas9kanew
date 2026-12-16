import { test, expect, vi } from "vitest";
import { Pool } from "pg";
import { randomUUID, randomInt } from "node:crypto";
import { storage } from "../src/server/storage.js";
import { decide, parseCommand } from "../src/shared/world.js";
import { gear, equip } from "../src/shared/gear.js";
import { spawn } from "../src/shared/layout.js";
import { approach, things } from "../src/shared/actions.js";
import { pantry, supply, wallet } from "../src/shared/market.js";
import { today } from "../src/shared/street.js";

test("only product IDs, quantities and market context come from the buyer", () => {
  const buy = { type: "buy", road: 1, day: 1, items: ["fish"], revision: 2 };
  expect(parseCommand(JSON.stringify(buy))).toEqual(buy);
  for (const patch of [
    { total: 1 },
    { items: [] },
    { items: ["toString"] },
    { items: Array(9).fill("nuts") },
    { road: 0 },
  ])
    expect(parseCommand(JSON.stringify({ ...buy, ...patch }))).toBeNull();
});
test("food moves between fridge and cooler without duplication", () => {
  const p = { ...spawn, plan: 0, x: 0, z: 0 };
  const key = things(p).find((o) => o.kind === "fridge")!.key,
    near = { ...p, ...approach(p, key) };
  const take = { type: "provision", key, food: "fish" } as const;
  const packed = equip(near, take)!;
  expect(pantry(packed).fish).toBe(0);
  expect(equip(packed, take)).toBeUndefined();
  expect(
    decide(
      { player: packed, light: true, revision: 0 },
      { type: "eat", key, food: "fish", revision: 0 },
    ),
  ).toBeNull();
  const unpack = { type: "unpack", key } as const;
  expect(parseCommand(JSON.stringify({ ...unpack, revision: 2 }))).toBeTruthy();
  const home = equip(packed, unpack)!;
  expect(pantry(home)).toEqual(pantry(p));
  expect(gear(home).cooler).toEqual([]);
  expect(equip(home, unpack)).toBeUndefined();
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "two players, one last meal, one payment even on retries",
  async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(1700000000000);
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      road = randomInt(1000000, 100000000);
    try {
      await db.migrate();
      const buyers = await Promise.all(
        [0, 1].map(async () => {
          const id = randomUUID();
          await db.create(id);
          await db.customize(id, "Alex", 0);
          const s = (await db.read(id))!;
          expect(
            (await db.apply(id, { type: "browse", revision: s.revision }))
              .event,
          ).toBeNull();
          const unit = s.player!.unit;
          await pool.query("UPDATE rooms SET player=$2 WHERE owner_hash=$1", [
            id,
            {
              ...s.player,
              unit,
              x: -4,
              z: -4,
              hall: { floor: 0, x: 0, z: 0 },
              visiting: road,
            },
          ]);
          const { state } = await db.apply(id, {
            type: "browse",
            revision: s.revision,
          });
          expect(state.player!.quote?.stock).toEqual(supply);
          return { id, revision: state.revision };
        }),
      );
      const day = today(Date.now());
      await pool.query("UPDATE markets SET stock=$2 WHERE road=$1", [
        road,
        { ...supply, fish: 1 },
      ]);
      const race = () =>
        Promise.all(
          buyers.map(({ id, revision }) =>
            db.apply(id, { type: "buy", items: ["fish"], revision, road, day }),
          ),
        );
      const results = await race();
      expect(results.map((r) => r.state.player!.quote!.result).sort()).toEqual([
        "sold",
        "stock",
      ]);
      expect((await race()).every((r) => !r.event)).toBe(true);
      for (const [i, { id }] of buyers.entries()) {
        const p = (await db.read(id))!.player!,
          won = results[i].state.player!.quote!.result === "sold";
        expect(wallet(p)).toBe(won ? 84 : 100);
        expect(gear(p).cooler).toEqual(won ? ["fish"] : []);
      }
      expect(
        (
          await pool.query(
            "SELECT till::int,stock FROM markets WHERE road=$1",
            [road],
          )
        ).rows,
      ).toEqual([{ till: 16, stock: { ...supply, fish: 0 } }]);
      const loser =
        buyers[
          results.findIndex((r) => r.state.player!.quote!.result === "stock")
        ];
      await pool.query("UPDATE markets SET day=day-1 WHERE road=$1", [road]);
      for (const [index, error] of ["expired", "funds"].entries()) {
        const { state } = await db.apply(loser.id, {
          type: "buy",
          revision: loser.revision + 1 + index,
          road,
          day: today(Date.now()) - 1 + index,
          items: Array(8).fill("fish"),
        });
        expect(state.player!.quote).toMatchObject({
          result: error,
          stock: supply,
        });
        expect(wallet(state.player!)).toBe(100);
      }
      const winner =
        buyers[
          results.findIndex((r) => r.state.player!.quote!.result === "sold")
        ];
      const full = await db.apply(winner.id, {
        type: "buy",
        revision: winner.revision + 1,
        road,
        day,
        items: Array(8).fill("berries"),
      });
      expect(full.state.player!.quote!.result).toBe("full");
      expect(wallet(full.state.player!)).toBe(84);
      expect(
        (
          await pool.query("SELECT total,balance FROM sales WHERE road=$1", [
            road,
          ])
        ).rows,
      ).toEqual([{ total: 16, balance: 84 }]);
    } finally {
      vi.useRealTimers();
      await pool.end();
      await db.close();
    }
  },
  30000,
);
