import { test, expect, vi } from "vitest";
import { Pool } from "pg";
import { randomUUID, randomInt } from "node:crypto";
import { storage } from "../src/server/storage.js";
import { parseCommand } from "../src/shared/world.js";
import type { Freight } from "../src/shared/freight.js";
import type { TeamCommand } from "../src/shared/team.js";
const claim = {
  type: "freight",
  action: "dispatch",
  id: 1,
  clone: false,
} as const;
test("the courier cannot supply pay, duration, recipient or carrier id", () => {
  const c = { ...claim, revision: 1 };
  expect(parseCommand(JSON.stringify(c))).toEqual(c);
  for (const x of [
    { fee: 80 },
    { seconds: 0 },
    { road: 1 },
    { id: 0 },
    { id: 2.3 },
    { clone: 1 },
    { worker: 3 },
  ])
    expect(parseCommand(JSON.stringify({ ...c, ...x }))).toBeNull();
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "one load, one courier, one handoff including offline and delegated trips",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url });
    const hub = randomInt(52000, 90000) * 3,
      day = 990000;
    const ids = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(day * 1440000 + 1000);
    const read = async (i: number) => (await db.read(ids[i]))!;
    const submit = async (i: number, c: Freight | TeamCommand) =>
      (await db.apply(ids[i], { ...c, revision: (await read(i)).revision }))
        .state.player!;
    const sell = async () => {
      const p = await submit(0, {
        type: "freight",
        action: "order",
        day,
        hub,
        goods: "salt",
        qty: 1,
      });
      const load = p.depot!.loads[0];
      vi.setSystemTime(load.due);
      const receipt = await submit(0, {
        type: "freight",
        action: "sell",
        id: load.id,
      });
      expect(receipt.depot?.routes?.jobs[0].id).toBe(load.id);
      return load.id;
    };
    const tick = async (t: number) => {
      vi.setSystemTime(t);
      await Promise.all([db.advance(t), db.advance(t)]);
    };
    try {
      await db.migrate();
      for (const [i, id] of ids.entries()) {
        await db.create(id);
        await db.customize(id, "Test", 1);
        await pool.query(
          "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
          [id, { studioUnit: (hub - i) * 16, coins: 100 }],
        );
      }
      const id = await sell();
      expect((await submit(3, { ...claim, id })).depot?.notice).toBe("taken");
      expect(
        (await submit(1, { ...claim, id, clone: true })).haul,
      ).toBeUndefined();
      const racers = await Promise.all([
        submit(1, { ...claim, id }),
        submit(2, { ...claim, id }),
      ]);
      expect(racers.filter((x) => x.haul)).toHaveLength(1);
      const winner = racers[0].haul ? 1 : 2;
      const trip = racers[winner - 1].haul!;
      expect(trip.road).toBe(hub - 2);
      await tick(trip.end - 1);
      expect((await read(winner)).player?.coins).toBe(100);
      await tick(trip.end);
      expect((await read(winner)).player?.coins).toBe(110);
      expect((await submit(winner, { ...claim, id })).depot?.notice).toBe(
        "taken",
      );
      await submit(1, { type: "team", action: "invite", look: 1, name: "Leo" });
      await submit(1, { type: "team", action: "train" });
      const second = await sell();
      const delegated = await submit(1, { ...claim, id: second, clone: true });
      expect(delegated.haul?.clone).toBe(true);
      expect(
        (
          await submit(1, {
            type: "team",
            action: "assign",
            delay: 0,
            rent: true,
            food: "oats",
            job: "pack",
          })
        ).member?.duty,
      ).toBeUndefined();
      await tick(delegated.haul!.end);
      const third = await sell();
      await submit(1, { type: "team", action: "automatic", enabled: true });
      await tick(Date.now());
      const auto = (await read(1)).player!;
      expect(auto.haul?.id).toBe(third);
      expect(auto.member?.daily?.count).toBe(1);
      await submit(1, { type: "team", action: "automatic", enabled: false });
      await tick(auto.haul!.end);
      await tick(auto.haul!.end + 5000);
      const done = await submit(1, { type: "freight", action: "view" });
      expect(done.member?.earned).toBe(20);
      expect(done.coins).toBe(winner === 1 ? 130 : 120);
      expect(done.depot?.routes?.received.salt).toBe(3);
      expect(done.depot?.routes?.jobs).toEqual([]);
      expect(done.haul).toBeUndefined();
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  30000,
);
