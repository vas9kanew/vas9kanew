import { test, expect } from "vitest";
import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import { storage } from "../src/server/storage.js";
import { parseCommand } from "../src/shared/world.js";
import { housing, tariff, atSite } from "../src/shared/housing.js";
import { studio, blockPlan } from "../src/shared/houses.js";
import { spawn } from "../src/shared/layout.js";
import type { Estate } from "../src/shared/estate.js";
test("beds count once per sleeping room and never in the kitchen", () => {
  expect(housing({ ...spawn, plan: studio })).toMatchObject({
    beds: 1,
    score: 100,
  });
  const bed = {
    paint: 0,
    items: [
      ["bed", 0, 0, 0],
      ["bed", 2, 2, 0],
    ],
  } as import("../src/shared/flat.js").Finish;
  expect(
    housing({ ...spawn, plan: blockPlan(6, 2), decor: { 2: bed, 3: bed } })
      .beds,
  ).toBe(2);
  expect(tariff(blockPlan(6, 2), true).total).toBe(6);
  expect(
    parseCommand(
      JSON.stringify({
        type: "estate",
        action: "pay",
        revision: 1,
        value: 0,
        site: 2,
        total: 0,
      }),
    ),
  ).toBeNull();
  const p = { ...spawn, x: 18, z: -4, hall: { floor: 0, x: 0, z: 0 }, unit: 1 };
  expect(atSite(p, 1)).toBe(true);
  expect(atSite(p, 3)).toBe(false);
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "rent, simultaneous keys, collection, renewal and free return",
  async () => {
    const db = storage(url!),
      pool = new Pool({ connectionString: url });
    const [owner, a, b] = [randomUUID(), randomUUID(), randomUUID()];
    try {
      await db.migrate();
      for (const id of [owner, a, b]) {
        await db.create(id);
        await db.customize(id, "Home", 1);
      }
      let site = 0;
      async function send(
        id: string,
        action: Estate["action"],
        value = 0,
        revision?: number,
      ) {
        return db.apply(id, {
          type: "estate",
          action,
          value,
          site,
          revision: revision ?? (await db.read(id))!.revision,
        });
      }
      site = (await send(owner, "build", blockPlan(6))).state.player!.site!.id;
      await pool.query("UPDATE sites SET ready=0 WHERE id=$1", [site]);
      expect(
        (await send(a, "mail")).state.player!.listings!.some((x) => x.city),
      ).toBe(true);
      expect((await send(a, "list", 0)).event).toBeNull();
      await send(owner, "list", 0);
      expect((await send(a, "move", 1103)).event).toBeNull();
      await send(owner, "list", 1);
      const race = await Promise.all(
        [a, b].map((id) => send(id, "move", 1103)),
      );
      expect(race.filter((x) => x.event)).toHaveLength(1);
      const [winner, other] = race[0].event ? [a, b] : [b, a];
      const s = (await db.read(winner))!,
        receipt = s.player!.payment!;
      expect(s.player!.coins).toBe(76);
      expect(receipt).toMatchObject({ site, utilities: 6, rent: 18 });
      expect((await send(winner, "pay", receipt.id)).event).toBeNull();
      expect((await send(other, "withdraw")).event).toBeNull();
      expect((await send(owner, "withdraw")).state.player!.coins).toBe(118);
      expect((await send(owner, "withdraw")).event).toBeNull();
      await pool.query(
        "UPDATE rooms SET player=jsonb_set(player,'{payment,until}','0') WHERE owner_hash=$1",
        [winner],
      );
      const renew = await Promise.all(
        [0, 1].map(() => send(winner, "pay", receipt.id, s.revision)),
      );
      expect(renew.filter((r) => r.event)).toHaveLength(1);
      expect((await db.read(winner))!.player!.coins).toBe(52);
      expect((await send(winner, "return")).state.player).toMatchObject({
        plan: studio,
        coins: 52,
      });
      expect((await db.read(winner))!.player!.lease).toBeUndefined();
      expect((await send(winner, "pay", receipt.id)).event).toBeNull();
      await pool.query(
        "UPDATE rooms SET player=jsonb_set(player,'{coins}','1') WHERE owner_hash=$1",
        [other],
      );
      expect((await send(other, "move", 1103)).event).toBeNull();
      expect((await send(owner, "move", 1103)).state.player!.coins).toBe(112);
      expect(
        (
          await pool.query(
            "SELECT count(*)::int AS n,sum(rent)::int AS total FROM housing_payments WHERE site=$1",
            [site],
          )
        ).rows[0],
      ).toEqual({ n: 3, total: 36 });
    } finally {
      await db.close();
      await pool.end();
    }
  },
  20000,
);
