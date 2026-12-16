import type { PoolClient } from "pg";
import { shelves } from "./autonomy.js";
import {
  people,
  output,
  locals,
  routines,
  firstMinute,
  workplace,
} from "../shared/residents.js";
import { dayMinutes } from "../shared/life.js";
import { prices, type Stock } from "../shared/market.js";
import type { Member } from "../shared/team.js";
import { hostel } from "../shared/team.js";
import { roles } from "../shared/work.js";
import type { Food } from "../shared/food.js";
const day = dayMinutes * 1000;
type Citizen = Member & {
  cash: number;
  purchases: number;
  units: number;
  meal?: Food;
  unpaid?: boolean;
};
type Event = "finish" | "purchase";
// Recurring jobs at the municipal depot. Each room has one resident.
// Index is local to the building, never used as a player id.
export function nextEvent(home: number, i: number, after: number) {
  const choices = (["finish", "purchase"] as Event[]).map((action) => {
    const offset = Math.round(
      (firstMinute(home, i) + routines[i][action]) * 1000,
    );
    const due = offset + (Math.floor((after - offset) / day) + 1) * day;
    return { action, due };
  });
  return choices[0].due < choices[1].due ? choices[0] : choices[1];
}
export async function settleBlock(db: PoolClient, road: number, now: number) {
  const base = road - ((road - 1) % 3);
  const created = await db.query(
    "INSERT INTO communities(base) VALUES($1) ON CONFLICT DO NOTHING RETURNING base",
    [base],
  );
  if (!created.rowCount) return;
  const rows = [];
  for (let home = base; home < base + 3; home++)
    for (const [i, p] of locals(home).entries()) {
      const member: Citizen = {
        name: p.name[0],
        look: i,
        trainedAt: now,
        earned: 0,
        experience: 0,
        cash: 18,
        purchases: 0,
        units: 0,
      };
      rows.push({
        home,
        room: i + 1,
        work: workplace(home, i),
        member,
        ...nextEvent(home, i, now),
      });
    }
  await db.query(
    `INSERT INTO city_clones SELECT * FROM jsonb_to_recordset($1) AS c(home integer,room integer,work integer,member jsonb,action text,due bigint)`,
    [JSON.stringify(rows)],
  );
}
export async function cityStep(db: PoolClient, now: number) {
  const row = (
    await db.query(
      "SELECT * FROM city_clones WHERE due<=$1 ORDER BY due,home,room LIMIT 1 FOR UPDATE SKIP LOCKED",
      [now],
    )
  ).rows[0];
  if (!row) return false;
  const { home, room, work } = row,
    i = room - 1,
    m: Citizen = row.member;
  const stock: Stock = await shelves(db, work, now);
  if (now - Number(row.due) >= day) {
    const next = nextEvent(home, i, now - day + 1);
    await db.query(
      "UPDATE city_clones SET action=$3,due=$4 WHERE home=$1 AND room=$2",
      [home, room, next.action, next.due],
    );
    return true;
  }
  if (row.action === "finish") {
    const pay = roles.pack.wage,
      net = pay - hostel;
    const product = output[people[i].job];
    stock[product] += 2;
    const result = await db.query(
      "UPDATE markets SET payroll=payroll-$2,stock=$3 WHERE road=$1 AND payroll+till>=$2",
      [work, net, stock],
    );
    m.unpaid = !result.rowCount;
    if (result.rowCount) {
      m.earned += pay;
      m.spent = (m.spent ?? 0) + hostel;
      m.cash += net;
      m.experience++;
      m.units += 2;
    }
  } else {
    const food = (["omelette", "oats", "berries"] as Food[]).find(
      (id) => stock[id] > 0 && prices[id] <= m.cash,
    );
    m.meal = food;
    if (food) {
      stock[food]--;
      await db.query("UPDATE markets SET till=till+$2,stock=$3 WHERE road=$1", [
        work,
        prices[food],
        stock,
      ]);
      m.cash -= prices[food];
      m.spent = (m.spent ?? 0) + prices[food];
      m.purchases++;
    }
  }
  // Skip missed cycles across downtime rather than replaying days of sales on fresh stock.
  const next = nextEvent(home, i, Number(row.due));
  await db.query(
    "UPDATE city_clones SET member=$3,action=$4,due=$5 WHERE home=$1 AND room=$2",
    [home, room, m, next.action, next.due],
  );
  return true;
}
export async function report(db: PoolClient, road: number) {
  return (
    await db.query(
      `SELECT home,room,work,member->'cash' AS cash,member->'experience' AS shifts,member->'units' AS units,member->'purchases' AS purchases,member->'meal' AS meal,member->'unpaid' AS unpaid FROM city_clones WHERE home=$1 ORDER BY room`,
      [road],
    )
  ).rows;
}
