import { test, expect, vi } from "vitest";
import { randomUUID, randomInt } from "node:crypto";
import { Pool } from "pg";
import { storage } from "../src/server/storage.js";
import { parseCommand, decide } from "../src/shared/world.js";
import type { Intent } from "../src/shared/layout.js";
import { secondsFor } from "../src/shared/services.js";
import { blockPlan } from "../src/shared/houses.js";
import { concurrentTick } from "./tick.js";

test("repair commands never accept client wages, clocks, or worker identities", () => {
  const c = { type: "repair", id: 1, clone: false, revision: 1 };
  expect(parseCommand(JSON.stringify(c))).toEqual(c);
  for (const change of [
    { id: 0 },
    { id: 2.5 },
    { id: 2147483648 },
    { clone: 1 },
    { worker: 1 },
    { road: 1 },
    { wage: 3 },
    { ends: 123 },
  ]) {
    expect(parseCommand(JSON.stringify({ ...c, ...change }))).toBeNull();
  }
  expect(parseCommand('{"type":"services","revision":0,"road":2}')).toBeNull();
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "one real rent receipt funds one worker despite concurrent claims, restart and duplicate ticks",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      ids = [randomUUID(), randomUUID(), randomUUID()];
    const road = randomInt(510001, 540000),
      site = 2 * road;
    const cmd = async (i: number, c: Intent) =>
      (
        await db.apply(ids[i], {
          ...c,
          revision: (await db.read(ids[i]))!.revision,
        })
      ).state.player!;
    const view = { type: "services" } as const;
    const now = 1440000 * 845000;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    try {
      await db.migrate();
      for (const [i, id] of ids.entries()) {
        await db.create(id);
        await db.customize(id, "Anna", 1);
        await pool.query(
          "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
          [id, { coins: 100, studioUnit: (road + (i === 2 ? 1 : 0)) * 16 - i }],
        );
      }
      await pool.query(
        "INSERT INTO sites(id,builder,plan,floors,ready) VALUES($1,0,$2,4,0)",
        [site, blockPlan(6)],
      );
      const moved = await cmd(0, {
        type: "estate",
        action: "move",
        site,
        value: 1101,
      });
      expect(moved.coins).toBe(92);
      const id = moved.payment!.id;
      const take = { type: "repair", id, clone: false } as const;
      const report = (await cmd(1, view)).services;
      expect(report).toMatchObject({
        available: 1,
        fund: 2,
        active: 0,
        jobs: [{ site, road, id, wage: 2 }],
      });
      expect(Object.keys(report!.jobs[0]).sort()).toEqual([
        "id",
        "road",
        "site",
        "wage",
      ]);
      expect((await db.read(ids[1]))!.player!.services).toBeUndefined();
      expect((await cmd(2, take)).services).toMatchObject({
        available: 0,
        error: true,
      });
      expect((await cmd(1, { ...take, clone: true })).repair).toBeUndefined();
      const race = await Promise.all([cmd(0, take), cmd(1, take)]);
      expect(race.filter((p) => p.repair)).toHaveLength(1);
      const win = race[0].repair ? 0 : 1;
      expect(race[1 - win].services).toMatchObject({
        error: true,
        active: 1,
        reserved: 2,
        fund: 0,
      });
      expect((await cmd(win, { type: "exchange" })).exchange).toBeUndefined();
      const end = now + secondsFor(2) * 1000;
      const restart = storage(url!);
      try {
        await restart.migrate();
        await concurrentTick(restart, end - 1);
        expect((await restart.read(ids[win]))!.player?.repair?.id).toBe(id);
        await concurrentTick(restart, end);
        await concurrentTick(restart, end + 1);
      } finally {
        await restart.close();
      }
      expect((await cmd(win, take)).services).toMatchObject({
        error: true,
        fund: 0,
        active: 0,
        last: { id },
      });
      const final = (await db.read(ids[win]))!.player!;
      expect(final.repairReceipt).toMatchObject({ id, wage: 2, clone: false });
      expect(final.coins).toBe(race[win].coins! + 2);
      expect((await db.read(ids[1 - win]))!.player!.coins).toBe(
        race[1 - win].coins,
      );
      expect(
        Number(
          (await pool.query("SELECT income FROM sites WHERE id=$1", [site]))
            .rows[0].income,
        ),
      ).toBe(6);
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  30000,
);
test.skipIf(!url)(
  "released studios, manual clone, relocation, and unpaid shop fallback share a single service ledger",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      owner = randomUUID();
    const road = randomInt(580000, 590000),
      site = road * 2 - 1;
    const now = 1440000 * 847000;
    const cmd = async (c: Intent) =>
      (
        await db.apply(owner, {
          ...c,
          revision: (await db.read(owner))!.revision,
        })
      ).state.player!;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    try {
      await db.migrate();
      await db.create(owner);
      await db.customize(owner, "Ivan", 0);
      const unit = (await db.read(owner))!.player!.unit;
      await pool.query(
        "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
        [
          owner,
          {
            coins: 100,
            studioUnit: road * 16,
            member: {
              name: "Anna",
              look: 1,
              trainedAt: now - 1,
              earned: 0,
              experience: 0,
            },
          },
        ],
      );
      const id = (
        await pool.query(
          "INSERT INTO housing_payments(tenant,studio,rent,utilities,paid_at) VALUES($1,$2,6,2,$3) RETURNING id",
          [unit, road * 16, now],
        )
      ).rows[0].id;
      const manual = await cmd({ type: "repair", clone: true, id });
      expect(manual.repair).toMatchObject({
        id,
        clone: true,
        site: null,
        road,
      });
      await pool.query(
        "INSERT INTO sites(id,builder,plan,floors,ready) VALUES($1,0,$2,4,0)",
        [site, blockPlan(6)],
      );
      const moved = await cmd({
        type: "estate",
        action: "move",
        site,
        value: 1101,
      });
      expect(moved.repair).toEqual(manual.repair);
      expect(moved.coins).toBe(92);
      const next = manual.repair!.end;
      vi.setSystemTime(next);
      await concurrentTick(db, next);
      expect((await db.read(owner))!.player).toMatchObject({
        member: { earned: 2 },
        coins: 94,
      });
      await pool.query(
        "UPDATE rooms SET player=jsonb_set(player,'{coins}','0') WHERE owner_hash=$1",
        [owner],
      );
      await cmd({ type: "team", action: "automatic", enabled: true });
      await concurrentTick(db, next);
      const active = (await db.read(owner))!.player!;
      expect(active.repair).toMatchObject({
        id: moved.payment!.id,
        clone: true,
        wage: 2,
      });
      expect(active.member?.daily?.count).toBe(1);
      await concurrentTick(db, active.repair!.end);
      expect((await db.read(owner))!.player).toMatchObject({
        coins: 2,
        member: { earned: 4, auto: { reason: "rest" } },
      });
      await cmd({ type: "team", action: "automatic", enabled: false });
    } finally {
      vi.useRealTimers();
      await pool.end();
      await db.close();
    }
  },
  30000,
);

test("a new apartment layout preserves a clone already working in transport or production", () => {
  const basic = {
    id: 1,
    road: 1,
    goods: "salt",
    clone: true,
    start: 10000,
    end: 42000,
    qty: 1,
  } as const;
  for (const action of [
    { haul: { ...basic, hub: 3, fee: 10, seconds: 32 } },
    { production: { ...basic, food: "soup" as const, wage: 14 } },
  ]) {
    const result = decide(
      {
        revision: 1,
        light: true,
        player: { ...action, unit: 1, x: 0, z: 0, shirt: 0, until: 0, plan: 0 },
      },
      { type: "plan", plan: blockPlan(6), index: 0, revision: 1 },
      12000,
    );
    expect(result).toMatchObject({ type: "playerChanged", player: action });
  }
});
