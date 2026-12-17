import { test, expect } from "vitest";
import { Pool } from "pg";
import { randomInt } from "node:crypto";
import { storage } from "../src/server/storage.js";
import { settleBlock, cityStep, report } from "../src/server/citizens.js";
import { hireLocal } from "../src/server/sidejob.js";
import { residents } from "../src/shared/residents.js";
import { supply } from "../src/shared/market.js";
import { dayLength } from "../src/shared/day.js";
const url = process.env.TEST_DATABASE_URL;
for (const trade of ["repair", "salt", "till", "pack"] as const)
  test.skipIf(!url)(
    "local job: " +
      trade +
      " is funded, exclusive, survives an offline tick and resumes the queue",
    async () => {
      const db = storage(url!),
        pool = new Pool({ connectionString: url }),
        c = await pool.connect();
      const road = randomInt(1300000, 1500000) * 3 + 1;
      try {
        await db.migrate();
        await c.query("BEGIN");
        await settleBlock(c, road, 0);
        await c.query(
          "CREATE TEMP TABLE city_clones ON COMMIT DROP AS SELECT * FROM public.city_clones WHERE home=" +
            road +
            " AND room=1",
        );
        const now = Array.from({ length: 1440 }, (_, i) => i * 1000).find(
          (t) => residents(road, t)[0].activity === "rest",
        )!;
        expect(now).toBeGreaterThan(60000);
        const due = now + 3 * dayLength;
        await c.query(
          "UPDATE city_clones SET action='start',due=$1,member=member||$2::jsonb",
          [due, { experience: trade === "pack" ? 0 : 3, cash: 10, earned: 0 }],
        );
        const read = async () => (await report(c, road))[0];
        const money = async () =>
          (
            await c.query(
              "select payroll,stock,basis from markets where road=$1",
              [road],
            )
          ).rows[0];
        await c.query(
          "insert into markets(road,day,stock,payroll) values($1,0,$2,0)",
          [road, supply],
        );
        if (trade === "repair") {
          await c.query(
            "insert into housing_payments(tenant,studio,rent,utilities,paid_at) values(1,$1,6,2,$2)",
            [road * 16, now - 59999],
          );
          expect(await hireLocal(c, road, now)).toBeUndefined();
          await c.query(
            "update housing_payments set paid_at=paid_at-1 where service_road=$1",
            [road],
          );
        } else if (trade === "salt") {
          await c.query(
            "insert into plant_stock(road,goods,qty,raw_cost) values($1,'salt',1,2100)",
            [road],
          );
          expect(await hireLocal(c, road, now)).toBeUndefined();
          await c.query(
            "update markets set payroll=14,stock=jsonb_set(stock,'{soup}','3') where road=$1",
            [road],
          );
          expect(await hireLocal(c, road, now)).toBeUndefined();
          await c.query(
            "update markets set stock=jsonb_set(stock,'{soup}','0') where road=$1",
            [road],
          );
        } else {
          await c.query("update markets set payroll=107 where road=$1", [road]);
          expect(await hireLocal(c, road, now)).toBeUndefined();
          await c.query("update markets set payroll=120 where road=$1", [road]);
        }
        await c.query("UPDATE city_clones SET rent_due=$1", [now + 3000]);
        expect(await hireLocal(c, road, now)).toBeUndefined();
        await c.query("UPDATE city_clones SET rent_due=null");
        const job = await hireLocal(c, road, now);
        expect(job?.trade).toBe(trade);
        expect(await hireLocal(c, road, now)).toBeUndefined();
        expect((await read()).assignment.trade).toBe(trade);
        expect(await cityStep(c, job!.end - 1)).toBe(false);
        const late = job!.end + dayLength;
        expect(await cityStep(c, late)).toBe(true);
        expect(await cityStep(c, late)).toBe(false);
        const r = await read();
        expect(r).toMatchObject({
          action: "start",
          due,
          cash: 10 + job!.wage,
          assignment: null,
        });
        expect(r.diary.notes[0]).toMatchObject({
          kind: "extra",
          delta: job!.wage,
          trade,
        });
        if (trade === "salt") {
          expect((await money()).stock.soup).toBe(5);
          expect(Number((await money()).basis)).toBe(3500);
          expect(
            (await c.query("select qty from plant_stock where road=$1", [road]))
              .rows[0].qty,
          ).toBe(0);
        } else if (trade === "repair") {
          expect(
            Number(
              (
                await c.query(
                  "select repaired from housing_payments where service_road=$1",
                  [road],
                )
              ).rows[0].repaired,
            ),
          ).toBe(late);
        } else {
          expect(Number((await money()).payroll)).toBe(120 - job!.wage);
          expect(
            Number(
              (
                await c.query("select paid_at from shifts where road=$1", [
                  road,
                ])
              ).rows[0].paid_at,
            ),
          ).toBe(late);
        }
      } finally {
        await c.query("ROLLBACK");
        c.release();
        await pool.end();
        await db.close();
      }
    },
  );
