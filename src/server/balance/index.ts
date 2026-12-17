import { marketRow } from "../stock.js";
import type { PoolClient } from "pg";
import {
  amounts,
  interval,
  regulate,
  windowSize,
  type Area,
  type Balance,
} from "../../shared/balance/policy.js";
import { currentDay, rates } from "../../shared/demand.js";
import { today } from "../../shared/street.js";
import { roles } from "../../shared/work.js";
import { types } from "../../shared/freight.js";
import { recipes } from "../../shared/production.js";
import { openings } from "../../shared/exchange.js";

export const reserveSchema = `
 ALTER TABLE communities ADD COLUMN review_at bigint NOT NULL DEFAULT 0,
 ADD COLUMN turn integer NOT NULL DEFAULT 0, ADD COLUMN reserve jsonb NOT NULL DEFAULT '{"oats":0,"berries":0,"vegetables":0}',
 ADD COLUMN spent bigint NOT NULL DEFAULT 0, ADD COLUMN released bigint NOT NULL DEFAULT 0;
 CREATE INDEX city_review ON communities(review_at,base);
 ALTER TABLE markets ADD COLUMN aid jsonb NOT NULL DEFAULT '{}';
 CREATE INDEX customer_receipts ON sales(buyer,road,paid_at DESC);
 CREATE TABLE reserve_frames(base integer REFERENCES communities,turn integer,at bigint NOT NULL,stores jsonb NOT NULL,held jsonb NOT NULL,PRIMARY KEY(base,turn));
 CREATE TABLE reserve_moves(base integer REFERENCES communities,turn integer,at bigint NOT NULL,road integer,item text,kind text NOT NULL,qty integer NOT NULL CHECK(qty>0),cost integer NOT NULL CHECK(cost>=0),PRIMARY KEY(base,turn,item,road));`;

const publicHouse =
  "SELECT id,income::float8 AS cash FROM sites WHERE builder=0 AND id BETWEEN $1 AND $2 AND ready=0 ORDER BY id LIMIT 1";
const shops =
  "SELECT road,stock,retail,(payroll+till)::float8 AS money FROM markets WHERE road BETWEEN $1 AND $2 ORDER BY road";
function areasFor(
  rows: {
    road: number;
    stock: import("../../shared/market.js").Stock;
    money: number;
    retail: import("../../shared/demand.js").Ledger | null;
  }[],
  now: number,
): Area[] {
  return rows.map(({ road, stock, money, retail }) => {
    const rate = rates(stock, currentDay(retail, today(now)));
    return {
      road,
      money,
      stock: amounts((k) => stock[k]),
      price: amounts((k) => rate[k]),
    };
  });
}
// One scheduled transaction per three districts. Never replay elapsed reviews.
// Lock order: community, markets in ascending road order, municipal landlord.
export async function review(db: PoolClient, now: number) {
  const c = (
    await db.query(
      "SELECT base,turn,reserve FROM communities WHERE review_at<=$1 ORDER BY review_at,base LIMIT 1 FOR UPDATE SKIP LOCKED",
      [now],
    )
  ).rows[0];
  if (!c) return false;
  const { base, turn, reserve } = c;
  const rows = (await db.query(shops + " FOR UPDATE", [base, base + 2])).rows;
  const site = (
    await db.query(publicHouse + " FOR UPDATE", [base * 2 - 1, base * 2 + 4])
  ).rows[0];
  const cash = site?.cash ?? 0;
  const next = regulate({ areas: areasFor(rows, now), reserve, cash, turn });
  let released = 0;
  for (const a of next.areas) {
    const changes = next.moves.filter((m) => m.road === a.road);
    if (!changes.length) continue;
    const aid: Record<string, number> = {};
    for (const m of changes)
      if (m.kind === "release") {
        aid[m.item] = now;
        released += m.qty;
      }
    const payment = changes.reduce((s, m) => s + m.cost, 0);
    await db.query(
      "UPDATE markets SET stock=stock||$2::jsonb,till=till+$3,aid=aid||$4::jsonb WHERE road=$1",
      [a.road, a.stock, payment, aid],
    );
  }
  const spent = cash - next.cash;
  if (spent)
    await db.query("UPDATE sites SET income=income-$2 WHERE id=$1", [
      site.id,
      spent,
    ]);
  for (const m of next.moves)
    await db.query(
      "INSERT INTO reserve_moves(base,turn,at,road,item,kind,qty,cost) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
      [base, turn, now, m.road, m.item, m.kind, m.qty, m.cost],
    );
  const stores = [0, 1, 2].map(
    (n) => next.areas.find((a) => a.road === base + n)?.stock ?? null,
  );
  await db.query(
    "INSERT INTO reserve_frames(base,turn,at,stores,held) VALUES($1,$2,$3,$4,$5)",
    [base, turn, now, JSON.stringify(stores), next.reserve],
  );
  await db.query("DELETE FROM reserve_frames WHERE base=$1 AND turn<=$2", [
    base,
    turn - windowSize,
  ]);
  await db.query(
    "UPDATE communities SET review_at=$2,turn=turn+1,reserve=$3,spent=spent+$4,released=released+$5 WHERE base=$1",
    [base, now + interval, next.reserve, spent, released],
  );
  return true;
}

// Called only for the planner. Shared lock keeps the treasury and stock on the
// same review while normal customer purchases continue.
export async function balanceReport(
  db: PoolClient,
  road: number,
  now: number,
): Promise<Balance> {
  const base = road - ((road - 1) % 3);
  const c = (
    await db.query(
      "SELECT turn,reserve,review_at,spent,released FROM communities WHERE base=$1 FOR SHARE",
      [base],
    )
  ).rows[0];
  await marketRow(db, road, now, true);
  const rows = (await db.query(shops, [base, base + 2])).rows;
  const cash =
    (await db.query(publicHouse, [base * 2 - 1, base * 2 + 4])).rows[0]?.cash ??
    0;
  const ledger = currentDay(
    rows.find((r) => r.road === road)?.retail ?? null,
    today(now),
  );
  const history = (
    await db.query(
      "SELECT at::float8 AS at,stores->($2::int) AS shelf,held AS reserve FROM reserve_frames WHERE base=$1 ORDER BY turn",
      [base, road - base],
    )
  ).rows.filter((r) => r.shelf !== null);
  const moves = (
    await db.query(
      "SELECT at::float8 AS at,road,item,kind,qty,cost FROM reserve_moves WHERE base=$1 ORDER BY turn DESC,item DESC,road DESC LIMIT 8",
      [base],
    )
  ).rows;
  const stats = (
    await db.query(
      `SELECT
 (SELECT count(*)::int FROM housing_payments WHERE service_road BETWEEN $1 AND $2 AND repaired IS NULL AND mechanic IS NULL) repairs,
 (SELECT count(*)::int FROM delivery_orders WHERE hub=$2 AND worker IS NULL) deliveries,
 (SELECT json_object_agg(work,n) FROM (SELECT work,count(*)::int n FROM city_clones
 WHERE home BETWEEN $1 AND $2 AND member->>'unpaid'='true' GROUP BY work) x) AS arrears`,
      [base, base + 2],
    )
  ).rows[0];
  const shifts = (
    await db.query(
      "SELECT road,role,started_at::float8 AS start,ends_at::float8 AS end FROM shifts s WHERE road BETWEEN $1 AND $2 AND (released_at IS NULL OR relief IS NOT NULL) AND ends_at>$3 AND NOT EXISTS(SELECT 1 FROM batches WHERE shift=s.id)",
      [base, base + 2, now],
    )
  ).rows;
  let free = 0;
  const areas = areasFor(rows, now);
  for (const a of areas) {
    let left = a.money;
    for (const role of ["pack", "till"] as const) {
      const count = Math.min(
        openings(
          shifts.filter((s) => s.road === a.road),
          role,
          now,
        ),
        Math.floor(left / roles[role].wage),
      );
      free += count;
      left -= count * roles[role].wage;
    }
  }
  const plants = (
    await db.query(
      `SELECT s.goods,s.qty,
 EXISTS(SELECT 1 FROM plant_batches b WHERE b.road=s.road AND b.finished IS NULL) AS running,
 (SELECT coalesce(sum(l.qty),0)::int FROM delivery_orders o JOIN freight_loads l ON l.id=o.load WHERE o.road=s.road AND l.goods=s.goods AND o.received IS NULL) AS inbound
 FROM plant_stock s WHERE s.road BETWEEN $1 AND $2`,
      [base, base + 2],
    )
  ).rows;
  const raw = types.map((goods, i) => {
    const plant = plants.find((r) => r.goods === goods);
    return {
      goods,
      qty: plant?.qty ?? 0,
      inbound: plant?.inbound ?? 0,
      running: plant?.running ?? false,
      output:
        rows.find((r) => r.road === base + i)?.stock[recipes[goods].food] ?? 0,
    };
  });
  return {
    road,
    at: now,
    turn: c.turn,
    due: Number(c.review_at),
    reserve: c.reserve,
    spent: Number(c.spent),
    released: Number(c.released),
    areas,
    cash,
    history,
    moves,
    raw,
    repairs: stats.repairs,
    deliveries: stats.deliveries,
    unpaidByRoad: stats.arrears ?? {},
    unpaid: Object.values<number>(stats.arrears ?? {}).reduce(
      (a, b) => a + b,
      0,
    ),
    openings: free,
    sales: amounts((k) => ledger.items[k]?.sold ?? 0),
    income: Object.values(ledger.items).reduce(
      (sum, x) => sum + (x?.income ?? 0),
      0,
    ),
  };
}
