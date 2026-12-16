import { expect, test, vi } from "vitest";
import { randomInt, randomUUID } from "node:crypto";
import { Pool } from "pg";
import { storage } from "../src/server/storage.js";
import { parseCommand } from "../src/shared/world.js";
import { openings, type ExchangeCommand } from "../src/shared/exchange.js";
import { market, roadNumber } from "../src/shared/street.js";
import { parking, stop } from "../src/shared/travel.js";
import { wallet } from "../src/shared/market.js";

const base = { type: "commute", road: 2, mode: "bus", job: "pack" } as const;
test("job board accepts only routes and job ids", () => {
  const cmd = { ...base, revision: 1 };
  expect(parseCommand(JSON.stringify(cmd))).toEqual(cmd);
  for (const patch of [
    { job: "toString" },
    { job: 0 },
    { job: 1.5 },
    { mode: "taxi" },
    { road: -1 },
    { fare: 0 },
    { started: 1 },
    { wage: 1000 },
  ])
    expect(parseCommand(JSON.stringify({ ...cmd, ...patch }))).toBeNull();
});
test("vacancies use peak employment on arrival, with half-open intervals", () => {
  const rows = [
    { role: "pack" as const, start: 0, end: 15000 },
    { role: "pack" as const, start: 15000, end: 30000 },
  ];
  expect(openings(rows, "pack", 7000)).toBe(1);
  expect(
    openings(
      [...rows, { role: "pack", start: 10000, end: 25000 }],
      "pack",
      7000,
    ),
  ).toBe(0);
  expect(openings(rows, "pack", 30000)).toBe(2);
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "city jobs share shifts and player kitchens, reserve on arrival and charge only winners",
  async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(1750000000000);
    const db = storage(url!),
      pool = new Pool({ connectionString: url });
    const home = 3 * randomInt(100000, 1000000) + 1,
      road = home + 1;
    const [a, b, c, d, e, f] = Array.from({ length: 6 }, () => randomUUID());
    const read = async (id: string) => (await db.read(id))!;
    const cmd = async (id: string, x: ExchangeCommand, revision?: number) =>
      (
        await db.apply(id, {
          ...x,
          revision: revision ?? (await read(id)).revision,
        })
      ).state.player!;
    const patch = async (id: string, data: object) =>
      pool.query(
        "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
        [id, data],
      );
    const browse = { type: "exchange" } as const;
    const bus = { ...base, road };
    try {
      await db.migrate();
      for (const id of [a, b, c, d, e, f]) {
        await db.create(id);
        await db.customize(id, "Guest", 0);
        await patch(id, { studioUnit: home * 16 });
      }
      expect(
        (await cmd(a, browse)).exchange?.districts.map((r) => r.road),
      ).toEqual([home, road, road + 1]);
      expect((await cmd(a, bus)).shift).toBeUndefined();
      for (const id of [a, b, c, d, e, f])
        await patch(id, { x: stop, z: -4, hall: { floor: 0, x: 0, z: 0 } });
      expect((await cmd(a, { ...bus, road: road + 3 })).shift).toBeUndefined();
      expect((await cmd(a, { ...bus, job: "till" })).exchange?.error).toBe(
        "skill",
      );
      expect((await cmd(a, { ...bus, mode: "car" })).exchange?.error).toBe(
        "route",
      );
      const started = Date.now() + 7000;
      const result = await Promise.all([a, b, c].map((id) => cmd(id, bus)));
      expect(result.filter((p) => p.shift)).toHaveLength(2);
      const loser = result.find((p) => !p.shift)!;
      expect(loser.exchange?.error).toBe("busy");
      expect(wallet(loser)).toBe(100);
      expect(roadNumber(loser)).toBe(home);
      const winner = [a, b, c][result.findIndex((p) => p.shift)];
      const snapshot = await read(winner);
      expect(snapshot.player).toMatchObject({
        until: started,
        x: market,
        coins: 98,
        visiting: road,
        shift: { started, ends: started + 15000, wage: 12 },
      });
      const finish = {
        type: "finishShift" as const,
        id: snapshot.player!.shift!.id,
        revision: snapshot.revision,
      };
      expect((await db.apply(winner, finish)).event).toBeNull();
      vi.setSystemTime(started + 15000);
      await Promise.all([db.apply(winner, finish), db.apply(winner, finish)]);
      expect((await read(winner)).player?.coins).toBe(110);
      await patch(d, { visiting: road, x: market });
      for (const action of ["fund", "hire"] as const)
        await db.apply(d, {
          type: "kitchen",
          action,
          revision: (await read(d)).revision,
          value: 0,
        });
      const advertised = (await cmd(e, browse)).exchange!.districts[1].offers;
      expect(advertised).toHaveLength(1);
      expect((await cmd(d, browse)).exchange!.districts[1].offers).toHaveLength(
        0,
      );
      const job = advertised[0].ticket;
      const hires = await Promise.all(
        [e, f].map((id) => cmd(id, { ...bus, job })),
      );
      expect(hires.filter((p) => p.shift)).toHaveLength(1);
      expect(hires.find((p) => p.shift)?.shift?.started).toBe(
        Date.now() + 7000,
      );
      expect(wallet(hires.find((p) => !p.shift)!)).toBe(100);
      expect(
        (await pool.query("SELECT cash FROM kitchens WHERE road=$1", [road]))
          .rows[0].cash,
      ).toBe(6);
      await patch(d, { x: parking, car: road });
      const rev = (await read(d)).revision;
      await Promise.all(
        [1, 2].map(() => cmd(d, { ...bus, mode: "car", road: home }, rev)),
      );
      expect((await read(d)).player).toMatchObject({
        coins: 69,
        car: home,
        shift: { road: home },
      });
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  25000,
);
