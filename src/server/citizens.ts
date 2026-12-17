import type { PoolClient } from "pg";
import { rentStudio, renew } from "./lodging.js";
import { record, fullness } from "../shared/day.js";
import { studioPrice, commuteCost, type Rental } from "../shared/lodging.js";
import { marketRow } from "./stock.js";
import {
  people,
  output,
  locals,
  routine,
  firstMinute,
  workplace,
} from "../shared/residents.js";
import { dayMinutes } from "../shared/life.js";

import { chooseMeal, type Decision, condition } from "../shared/demand.js";
import { pricing, checkout } from "./retail.js";
import { type Stock } from "../shared/market.js";
import type { Member } from "../shared/team.js";
import { hostel } from "../shared/team.js";
import { roles } from "../shared/work.js";
import type { Food } from "../shared/food.js";
const day = dayMinutes * 1000;
type Citizen = Member & {
  rental?: Rental;
  cash: number;
  decision?: Decision;
  supplied?: Food;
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
      (firstMinute(home, i) + routine(home, i)[action]) * 1000,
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
    `INSERT INTO city_clones(home,room,work,member,action,due) SELECT * FROM jsonb_to_recordset($1) AS c(home integer,room integer,work integer,member jsonb,action text,due bigint)`,
    [JSON.stringify(rows)],
  );
}
export async function cityStep(db: PoolClient, now: number) {
  const row = (
    await db.query(
      "SELECT * FROM city_clones WHERE LEAST(due,rent_due)<=$1 ORDER BY LEAST(due,rent_due),home,room LIMIT 1 FOR UPDATE SKIP LOCKED",
      [now],
    )
  ).rows[0];
  if (!row) return false;
  const { home, room, work } = row,
    i = room - 1,
    m: Citizen = row.member;
  if (
    m.rental &&
    m.rental.until <= now &&
    (row.action !== "finish" ||
      Number(row.due) > now ||
      now - Number(row.due) >= day)
  ) {
    await renew(db, row, now);
    return true;
  }
  if (now - Number(row.due) >= day) {
    const next = nextEvent(home, i, now - day + 1);
    await db.query(
      "UPDATE city_clones SET action=$3,due=$4 WHERE home=$1 AND room=$2",
      [home, room, next.action, next.due],
    );
    return true;
  }
  const supper = row.action === "supper";
  const shop = supper ? home : work;
  const market = await marketRow(db, shop, now);
  const stock: Stock = market.stock;
  if (row.action === "finish") {
    const before = m.cash,
      movedFromDorm = !m.rental;
    const pay = roles.pack.wage,
      fare = commuteCost(home, work);
    // Keep the old dorm subsidy: 3 coins go back to the municipal fund.
    // Apartment rent goes to the landlord instead.
    if (market.fund >= pay && !m.rental) {
      m.cash += pay - fare;
      await rentStudio(db, row, now);
      m.cash -= pay - fare;
    }
    const lodging = m.rental ? 0 : hostel,
      net = pay - lodging;
    const regular = output[people[i].job];
    const product =
      (["oats", "vegetables", "berries"] as Food[])
        .filter((id) => ["empty", "low"].includes(condition(id, stock[id])))
        .sort((a, b) => stock[a] - stock[b])[0] ?? regular;
    stock[product] += 2;
    const result = await db.query(
      "UPDATE markets SET payroll=payroll-$2,stock=$3 WHERE road=$1 AND payroll+till>=$2",
      [work, net, stock],
    );
    m.unpaid = !result.rowCount;
    if (result.rowCount) {
      m.earned += pay;
      m.spent = (m.spent ?? 0) + lodging + fare;
      m.cash += net - fare;
      m.experience++;
      m.units += 2;
      m.supplied = product;
    }
    m.diary = record(m.diary, {
      at: now,
      kind: m.unpaid ? "unpaid" : "wage",
      delta:
        m.cash - before + (movedFromDorm && m.rental ? studioPrice.total : 0),
      road: work,
    });
    if (movedFromDorm && m.rental)
      m.diary = record(m.diary, {
        at: now,
        kind: "home",
        delta: -studioPrice.total,
      });
  } else {
    const offer = pricing(market);
    const decision = chooseMeal(
      i,
      m.cash,
      market.day,
      stock,
      offer.rates,
      shop,
      m.decision,
      (m.rental ? studioPrice.total : hostel) + commuteCost(home, work),
      fullness(m.diary, now) < 45,
    );
    const { meal: food, wanted } = decision;
    m.decision = decision;
    m.meal = food;
    const paid = await checkout(
      db,
      shop,
      stock,
      offer,
      "residents",
      food ? [food] : [],
      food !== wanted ? wanted : undefined,
    );
    m.diary = record(
      m.diary,
      {
        at: now,
        kind: food ? "meal" : wanted ? "empty" : "save",
        delta: -paid,
        food,
        road: shop,
      },
      decision.calories,
    );
    if (food) {
      m.cash -= paid;
      m.spent = (m.spent ?? 0) + paid;
      m.purchases++;
    }
  }
  // Skip missed cycles across downtime rather than replaying days of sales on fresh stock.
  const due = Number(row.due);
  const retry =
    due +
    Math.round(routine(home, i).supper * 1000) -
    Math.round(routine(home, i).purchase * 1000);
  const next =
    row.action === "purchase" && !m.meal && retry > now
      ? { action: "supper", due: retry }
      : nextEvent(home, i, due);
  await db.query(
    "UPDATE city_clones SET member=$3,action=$4,due=$5,rent_due=$6 WHERE home=$1 AND room=$2",
    [home, room, m, next.action, next.due, m.rental?.until ?? null],
  );
  return true;
}
export async function report(db: PoolClient, road: number) {
  return (
    await db.query(
      `SELECT home,room,work,action,due::float8 AS due,member->'diary' AS diary,member->'rental' AS rental,(member->'decision')-'nutrition' AS decision,member->'supplied' AS supplied,member->'cash' AS cash,member->'experience' AS shifts,member->'units' AS units,member->'purchases' AS purchases,member->'meal' AS meal,member->'unpaid' AS unpaid FROM city_clones WHERE home=$1 ORDER BY room`,
      [road],
    )
  ).rows;
}
