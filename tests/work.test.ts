import { test, expect, vi } from "vitest";
import { randomUUID, randomInt } from "node:crypto";
import { Pool } from "pg";
import { storage } from "../src/server/storage.js";
import { parseCommand } from "../src/shared/world.js";
import { initialFund, roles } from "../src/shared/work.js";
import { today } from "../src/shared/street.js";
import { prices } from "../src/shared/market.js";
test("a shift cannot specify a wage or a clock", () => {
  const apply = { type: "startShift", role: "pack", revision: 0 };
  expect(parseCommand(JSON.stringify(apply))).toEqual(apply);
  for (const fields of [
    { wage: 100 },
    { now: 1 },
    { role: "constructor" },
    { role: 0 },
    { type: "finishShift", id: 1 },
  ]) {
    expect(parseCommand(JSON.stringify({ ...apply, ...fields }))).toBeNull();
  }
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "shared vacancies, reserved wages, offline completion and exactly one payment",
  async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(1750000000000);
    const pool = new Pool({ connectionString: url }),
      road = randomInt(10000000, 100000000);
    let db = storage(url!);
    try {
      await db.migrate();
      const workers = await Promise.all(
        [1, 2, 3].map(async () => {
          const id = randomUUID();
          await db.create(id);
          await db.customize(id, "Alex", 0);
          const s = (await db.read(id))!;
          expect(
            (
              await db.apply(id, {
                type: "startShift",
                role: "pack",
                revision: s.revision,
              })
            ).event,
          ).toBeNull();
          await pool.query("UPDATE rooms SET player=$2 WHERE owner_hash=$1", [
            id,
            {
              ...s.player,
              x: -4,
              z: -4,
              hall: { floor: 0, x: 0, z: 0 },
              visiting: road,
            },
          ]);
          const trial = await db.apply(id, {
            type: "startShift",
            role: "till",
            revision: s.revision,
          });
          expect(trial.state.player?.board?.error).toBe("skill");
          return { id, revision: trial.state.revision };
        }),
      );
      const race = await Promise.all(
        workers.map(({ id, revision }) =>
          db.apply(id, { type: "startShift", role: "pack", revision }),
        ),
      );
      expect(race.filter((r) => r.state.player?.shift)).toHaveLength(
        roles.pack.slots,
      );
      expect(
        race.filter((r) => r.state.player?.board?.error === "busy"),
      ).toHaveLength(1);
      const index = race.findIndex((r) => r.state.player?.shift);
      const { id } = workers[index],
        s = race[index].state,
        shift = s.player!.shift!;
      const cmd = {
        type: "finishShift",
        id: shift.id,
        revision: s.revision,
      } as const;
      expect((await db.apply(id, cmd)).event).toBeNull();
      expect(
        (
          await db.apply(id, {
            type: "walk",
            x: 0,
            z: -4,
            revision: s.revision,
          })
        ).event,
      ).toBeNull();
      await db.close();
      db = storage(url!);
      vi.setSystemTime(shift.ends);
      const retry = await Promise.all([db.apply(id, cmd), db.apply(id, cmd)]);
      expect(retry.filter((r) => r.event)).toHaveLength(1);
      const paid = (await db.read(id))!;
      expect(paid.player?.coins).toBe(100 + shift.wage);
      expect(paid.player?.career?.experience).toBe(1);
      expect(
        (await db.apply(id, { ...cmd, revision: paid.revision })).event,
      ).toBeNull();
      const second = (
        await db.apply(id, {
          type: "startShift",
          role: "pack",
          revision: paid.revision,
        })
      ).state;
      vi.setSystemTime(second.player!.shift!.ends);
      const qualified = (
        await db.apply(id, {
          type: "finishShift",
          id: second.player!.shift!.id,
          revision: second.revision,
        })
      ).state;
      expect(qualified.player?.career?.experience).toBe(2);
      const board = (
        await db.apply(id, { type: "vacancies", revision: qualified.revision })
      ).state;
      expect(board.player?.board?.fund).toBe(initialFund - 3 * shift.wage);
      await pool.query("UPDATE markets SET payroll=$2 WHERE road=$1", [
        road,
        roles.till.wage - prices.berries,
      ]);
      const denied = (
        await db.apply(id, {
          type: "startShift",
          role: "till",
          revision: board.revision,
        })
      ).state;
      expect(denied.player?.board?.error).toBe("fund");
      const purchase = (
        await db.apply(id, {
          type: "buy",
          road,
          day: today(Date.now()),
          items: ["berries"],
          revision: denied.revision,
        })
      ).state;
      const cashier = (
        await db.apply(id, {
          type: "startShift",
          role: "till",
          revision: purchase.revision,
        })
      ).state;
      expect(cashier.player?.shift?.wage).toBe(roles.till.wage);
      expect(
        (
          await pool.query(
            "SELECT (payroll+till)::int AS fund FROM markets WHERE road=$1",
            [road],
          )
        ).rows[0].fund,
      ).toBe(0);
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  30000,
);

import { hero } from "../src/client/hero.js";
import { spawn } from "../src/shared/layout.js";
import { presence } from "../src/server/neighbors.js";
import { Group } from "three";
test("public work pose animates and resets without exposing payroll", () => {
  const hub = presence(() => {});
  const shift = {
    id: 4,
    started: 10000,
    ends: 25000,
    role: "pack" as const,
    wage: 12,
    road: 1,
  };
  const player = {
    ...spawn,
    unit: 1,
    x: -4,
    z: -4,
    hall: { floor: 0, x: 0, z: 0 },
    shift,
    coins: 100,
  };
  hub.update("worker", player);
  const [neighbor] = hub.update("guest", {
    ...player,
    unit: 2,
    shift: undefined,
  });
  expect(neighbor.working).toEqual({
    role: "pack",
    started: 10000,
    ends: 25000,
  });
  expect(neighbor).not.toHaveProperty("coins");
  let frame: FrameRequestCallback = () => {};
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frame = fn;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  try {
    const scene = new Group(),
      move = hero(
        scene,
        () => {},
        () => {},
      );
    move(spawn, true, 10000, neighbor.working);
    const arm = scene.getObjectByName("rightShoulder")!;
    frame(performance.now() + 500);
    expect(arm.rotation.x).toBeLessThan(-0.4);
    move(spawn, false, 25000);
    expect(arm.rotation.x).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});
