import { expect, test, vi } from "vitest";
import { randomInt, randomUUID } from "node:crypto";
import { Pool } from "pg";
import { storage } from "../src/server/storage.js";
import { type TeamCommand, doneAt, phase } from "../src/shared/team.js";
import { parseCommand, decide } from "../src/shared/world.js";
import { spawn } from "../src/shared/layout.js";
import { blockPlan, studio } from "../src/shared/houses.js";
import { pantry } from "../src/shared/market.js";

const invite = {
  type: "team",
  action: "invite",
  name: "Мика",
  look: 1,
} as const;
const assign = {
  type: "team",
  action: "assign",
  job: "pack",
  food: "oats",
  delay: 0,
  rent: true,
} as const;
const collect = { type: "team", action: "collect" } as const;
test("team commands cannot set pay, dates or personnel ids", () => {
  for (const c of [invite, assign, collect]) {
    const cmd = { ...c, revision: 0 };
    expect(parseCommand(JSON.stringify(cmd))).toEqual(cmd);
    for (const patch of [{ worker: -1 }, { wage: 800 }, { started: 5 }])
      expect(parseCommand(JSON.stringify({ ...cmd, ...patch }))).toBeNull();
  }
  for (const patch of [
    { job: "bad" },
    { delay: -1 },
    { food: "toString" },
    { rent: 1 },
  ])
    expect(
      parseCommand(JSON.stringify({ ...assign, ...patch, revision: 1 })),
    ).toBeNull();
  expect(
    parseCommand(JSON.stringify({ ...invite, name: " ", revision: 1 })),
  ).toBeNull();
});
test("team survives a move", () => {
  const member = { name: "Kai", experience: 1, earned: 12, look: 0 };
  const move = decide(
    {
      revision: 1,
      light: false,
      player: { ...spawn, unit: 2, plan: studio, member },
    },
    { type: "plan", plan: blockPlan(6, 2), index: 0, revision: 1 },
  );
  expect(move?.type === "playerChanged" && move.player.member).toEqual(member);
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "training, food, room, shared vacancies, remote kitchen and one offline payout",
  async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(1750000000000);
    const db = storage(url!),
      pool = new Pool({ connectionString: url }),
      road = randomInt(1000000, 10000000);
    const [a, b, c] = [randomUUID(), randomUUID(), randomUUID()];
    const read = async (id: string) => (await db.read(id))!;
    async function cmd(id: string, c: TeamCommand, revision?: number) {
      return (
        await db.apply(id, {
          ...c,
          revision: revision ?? (await read(id)).revision,
        })
      ).state.player!;
    }
    const patch = async (id: string, fields: object) =>
      pool.query(
        "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
        [id, fields],
      );
    try {
      await db.migrate();
      for (const id of [a, b, c]) {
        await db.create(id);
        await db.customize(id, "Test", 0);
        await patch(id, {
          studioUnit: 16 * road,
          plan: studio,
          visiting: road + 1,
        });
        await cmd(id, invite);
        await cmd(id, { type: "team", action: "train" });
      }
      expect((await cmd(a, assign)).teamError).toBe("skill");
      vi.setSystemTime(Date.now() + 10000);
      expect((await cmd(a, { ...assign, job: "till" })).teamError).toBe(
        "skill",
      );
      expect((await cmd(a, { ...assign, rent: false })).teamError).toBe("rent");
      await patch(a, { pantry: { ...pantry(spawn), oats: 0 } });
      expect((await cmd(a, assign)).teamError).toBe("food");
      await patch(a, {
        pantry: pantry(spawn),
        decor: { 0: { items: [], paint: 0 } },
      });
      expect((await cmd(a, assign)).teamError).toBe("room");
      await patch(a, { decor: {} });
      const results = await Promise.all([a, b, c].map((id) => cmd(id, assign)));
      expect(results.filter((p) => p.member?.duty)).toHaveLength(2);
      const blocked = results.find((p) => p.teamError);
      expect(blocked?.teamError).toBe("busy");
      expect(pantry(blocked!).oats).toBe(2);
      const id = [a, b, c][results.findIndex((p) => p.member?.duty)];
      const working = (await read(id)).player!,
        d = working.member!.duty!;
      expect(d.shift.road).toBe(road);
      expect(working.coins).toBe(97);
      expect(working.pantry?.oats).toBe(1);
      expect((await cmd(id, assign)).pantry?.oats).toBe(1);
      expect(phase(d, Date.now())).toBe(1);
      expect(phase(d, d.shift.started)).toBe(3);
      expect((await cmd(id, collect)).coins).toBe(97);
      vi.setSystemTime(doneAt(d));
      const rev = (await read(id)).revision;
      await Promise.all([cmd(id, collect, rev), cmd(id, collect, rev)]);
      const paid = await cmd(id, collect);
      expect(paid.coins).toBe(109);
      expect(paid.member?.experience).toBe(1);
      await patch(id, {
        plan: blockPlan(6, 2),
        studioUnit: null,
        lease: { site: road * 2, section: 1, floor: 1, door: 1 },
        decor: { 2: { items: [["bed", 0, 0, 0]], paint: 0 } },
      });
      await pool.query(
        "INSERT INTO kitchens(road,owner,cash) VALUES($1,$2,30)",
        [road, paid.unit],
      );
      const kitchen = await cmd(id, {
        ...assign,
        job: "fish",
        delay: 30,
        rent: false,
      });
      expect(kitchen.coins).toBe(109);
      expect(kitchen.member?.duty?.shift.started).toBe(Date.now() + 40000);
      expect(
        (await pool.query("SELECT cash FROM kitchens WHERE road=$1", [road]))
          .rows[0].cash,
      ).toBe(2);
      vi.setSystemTime(doneAt(kitchen.member!.duty!));
      expect((await cmd(id, collect)).member?.experience).toBe(2);
      const cashier = await cmd(id, {
        ...assign,
        job: "till",
        food: "fish",
        rent: false,
      });
      expect(cashier.member?.duty?.shift.wage).toBe(22);
    } finally {
      vi.useRealTimers();
      await db.close();
      await pool.end();
    }
  },
  25000,
);
import { presence } from "../src/server/neighbors.js";
test("same-street players see only the clone's travel pose", () => {
  const street = presence(() => {});
  const now = Date.now();
  const p = {
    ...spawn,
    unit: 1,
    plan: studio,
    hall: { floor: 0, x: 0, z: 0 },
    member: {
      name: "Kai",
      look: 1,
      experience: 2,
      earned: 24,
      duty: {
        shift: {
          id: 1,
          road: 1,
          role: "pack" as const,
          wage: 12,
          started: now,
          ends: now + 15000,
        },
        gate: -18,
        food: "fish" as const,
        fee: 3,
        job: "pack" as const,
      },
    },
  };
  street.update("a", p);
  const list = street.update("b", { ...p, unit: 2, member: undefined });
  expect(list[0].companion).toEqual({
    name: "Kai",
    look: 1,
    gate: -18,
    started: now,
    ends: now + 15000,
  });
  expect(street.update("c", { ...p, unit: 17, member: undefined })).toEqual([]);
  street.leave("a");
  expect(street.update("b", { ...p, unit: 2, member: undefined })).toEqual([]);
});
