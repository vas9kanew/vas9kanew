import type { PoolClient } from "pg";
import { fullness, record, type Diary } from "../shared/day.js";
import { residents } from "../shared/residents.js";
import { secondsFor } from "../shared/services.js";
import { today } from "../shared/street.js";
import { openings } from "../shared/exchange.js";
import { roles, isRole } from "../shared/work.js";
import { recipes } from "../shared/production.js";
import type { Goods } from "../shared/freight.js";
import {
  sidePolicy as policy,
  type Assignment,
  type Trade,
} from "../shared/sidejob.js";
import { interval } from "../shared/balance/policy.js";
import { openMachine, closeMachine } from "./production.js";
import { retailBookings } from "./work.js";

// Zero is reserved for municipal workers. Positive and negative unit IDs
// continue to identify heroes and their companions respectively.
export const dispatchSchema = `
ALTER TABLE communities ADD COLUMN dispatch_at bigint NOT NULL DEFAULT 0;
CREATE INDEX next_dispatch ON communities(dispatch_at,base);
ALTER TABLE markets ADD COLUMN staffed_day bigint;
ALTER TABLE shifts ADD COLUMN citizen integer REFERENCES city_clones(resident), ADD CHECK ((worker=0)=(citizen IS NOT NULL));
ALTER TABLE plant_batches ADD COLUMN citizen integer REFERENCES city_clones(resident), ADD CHECK ((worker=0)=(citizen IS NOT NULL));
ALTER TABLE housing_payments ADD COLUMN citizen integer REFERENCES city_clones(resident), ADD CHECK ((coalesce(mechanic,1)=0)=(citizen IS NOT NULL));
DROP INDEX outstanding_shift;
CREATE UNIQUE INDEX outstanding_shift ON shifts(worker) WHERE worker<>0 AND paid_at IS NULL AND released_at IS NULL;
DROP INDEX plant_worker;
CREATE UNIQUE INDEX plant_worker ON plant_batches(worker) WHERE worker<>0 AND finished IS NULL;
DROP INDEX service_worker;
CREATE UNIQUE INDEX service_worker ON housing_payments(mechanic) WHERE mechanic<>0 AND repaired IS NULL;
CREATE INDEX waiting_repairs ON housing_payments(service_road,paid_at,id) WHERE mechanic IS NULL;`;

type Worker = {
  resident: number;
  home: number;
  room: number;
  due: string;
  rent_due: string | null;
  action: Assignment["action"];
  member: {
    cash: number;
    earned: number;
    experience: number;
    diary?: Diary;
    extraDay?: number;
    assignment?: Assignment;
  };
};
type Offer = {
  trade: Trade;
  wage: number;
  seconds: number;
  priority: number;
  required: number;
};
export async function allocate(db: PoolClient, now: number) {
  const city = (
    await db.query(
      "SELECT base FROM communities WHERE dispatch_at<=$1 ORDER BY dispatch_at,base LIMIT 1 FOR UPDATE SKIP LOCKED",
      [now],
    )
  ).rows[0];
  if (!city) return false;
  await db.query("UPDATE communities SET dispatch_at=$2 WHERE base=$1", [
    city.base,
    now + interval,
  ]);
  for (let road = city.base; road < city.base + 3; road++)
    await hireLocal(db, road, now);
  return true;
}
// Caller holds the city dispatch lock. Never reserve a resident across a meal,
// a rent deadline, the next shift or sleep.
export async function hireLocal(db: PoolClient, road: number, now: number) {
  const free = residents(road, now)
    .filter((n) => n.road === road && ["rest", "stroll"].includes(n.activity))
    .map((n) => n.room);
  if (!free.length) return;
  const pool = (
    await db.query<Worker>(
      `SELECT resident,home,room,member,due,rent_due,action FROM city_clones WHERE home=$1 AND room=ANY($2::int[]) AND action IN ('start','purchase','supper') AND due>$3 ORDER BY (member->>'cash')::int,room FOR UPDATE SKIP LOCKED`,
      [road, free, now],
    )
  ).rows.filter(
    (r) =>
      r.member.extraDay !== today(now) &&
      fullness(r.member.diary, now) >= policy.minSatiety,
  );
  if (!pool.length) return;
  const offers: Offer[] = [];
  const ticket = (
    await db.query(
      "SELECT id,utilities AS wage FROM housing_payments WHERE service_road=$1 AND mechanic IS NULL AND paid_at<=$2 ORDER BY paid_at,id LIMIT 1 FOR UPDATE SKIP LOCKED",
      [road, now - policy.grace],
    )
  ).rows[0];
  if (ticket)
    offers.push({
      trade: "repair",
      priority: 1,
      wage: ticket.wage,
      seconds: secondsFor(ticket.wage),
      required: 0,
    });
  const input = (
    await db.query<{
      road: number;
      goods: Goods;
      qty: number;
      raw_cost: string;
    }>(
      "SELECT road,goods,qty,raw_cost FROM plant_stock WHERE road=$1 AND qty>0 FOR UPDATE SKIP LOCKED",
      [road],
    )
  ).rows[0];
  const shop = (
    await db.query(
      "SELECT payroll+till AS money,stock,staffed_day FROM markets WHERE road=$1 FOR UPDATE SKIP LOCKED",
      [road],
    )
  ).rows[0];
  if (shop) {
    const money = Number(shop.money);
    if (input) {
      const recipe = recipes[input.goods];
      if (shop.stock[recipe.food] <= policy.lowStock && money >= recipe.wage)
        offers.push({
          trade: input.goods,
          priority: 2,
          wage: recipe.wage,
          seconds: recipe.seconds,
          required: 1,
        });
    }
    if (
      Number(shop.staffed_day ?? -1) !== today(now) &&
      money >= (policy.reserveShifts + 1) * roles.pack.wage
    ) {
      const slots = await retailBookings(db, road, now);
      for (const role of ["pack", "till"] as const) {
        const job = roles[role];
        if (
          money >= policy.reserveShifts * roles.pack.wage + job.wage &&
          openings(slots, role, now) > 0
        )
          offers.push({ trade: role, priority: 0, ...job });
      }
    }
  }
  for (const offer of offers.sort(
    (a, b) => b.priority - a.priority || b.wage - a.wage,
  )) {
    const { trade, wage, seconds } = offer,
      end = now + seconds * 1000;
    const later = residents(road, end);
    const r = pool.find(
      (r) =>
        r.member.experience >= offer.required &&
        Number(r.due) > end &&
        (!r.rent_due || Number(r.rent_due) > end) &&
        later[r.room - 1].road === road &&
        later[r.room - 1].activity !== "sleep",
    );
    if (!r) continue;
    let id: number;
    if (trade === "repair") {
      id = ticket.id;
      const ok = await db.query(
        "UPDATE housing_payments SET citizen=$2,mechanic=0,started=$3,ends=$4 WHERE id=$1 AND mechanic IS NULL",
        [id, r.resident, now, end],
      );
      if (!ok.rowCount) continue;
    } else if (isRole(trade)) {
      await db.query(
        "UPDATE markets SET payroll=payroll-$2,staffed_day=$3 WHERE road=$1",
        [road, wage, today(now)],
      );
      id = (
        await db.query(
          "INSERT INTO shifts(worker,citizen,road,role,started_at,ends_at,wage) VALUES(0,$1,$2,$3,$4,$5,$6) RETURNING id",
          [r.resident, road, trade, now, end, wage],
        )
      ).rows[0].id;
    } else {
      const run = await openMachine(db, input, now, 0, false, r.resident);
      if (!run) continue;
      id = run.id;
    }
    const m = r.member;
    m.assignment = {
      id,
      trade,
      wage,
      end,
      resume: Number(r.due),
      action: r.action,
    };
    m.extraDay = today(now);
    m.diary = record(m.diary, {
      at: now,
      kind: "accepted",
      delta: 0,
      trade,
      road,
    });
    await db.query(
      "UPDATE city_clones SET member=$2,action='extra',due=$3 WHERE resident=$1",
      [r.resident, m, end],
    );
    return m.assignment;
  }
}
export async function finishExtra(db: PoolClient, r: Worker, now: number) {
  const m = r.member,
    a = m.assignment;
  if (!a || a.end !== Number(r.due) || now < a.end)
    throw Error("Invalid local assignment");
  const args = [a.id, r.resident, now];
  const receipt =
    a.trade === "repair"
      ? (
          await db.query(
            "UPDATE housing_payments SET repaired=$3 WHERE id=$1 AND citizen=$2 AND ends<=$3 AND repaired IS NULL RETURNING utilities AS wage",
            args,
          )
        ).rows[0]
      : isRole(a.trade)
        ? (
            await db.query(
              "UPDATE shifts SET paid_at=$3 WHERE id=$1 AND citizen=$2 AND ends_at<=$3 AND paid_at IS NULL AND released_at IS NULL RETURNING wage",
              args,
            )
          ).rows[0]
        : await closeMachine(db, a.id, 0, now, r.resident);
  if (receipt?.wage !== a.wage) throw Error("Local payroll mismatch");
  m.cash += a.wage;
  m.earned += a.wage;
  m.experience++;
  m.diary = record(m.diary, {
    at: now,
    kind: "extra",
    delta: a.wage,
    trade: a.trade,
    road: r.home,
  });
  delete m.assignment;
  await db.query(
    "UPDATE city_clones SET member=$2,action=$3,due=$4 WHERE resident=$1",
    [r.resident, m, a.action, a.resume],
  );
  return true;
}
