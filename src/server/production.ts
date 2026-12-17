import type { PoolClient } from "pg";
import type { Player } from "../shared/layout.js";
import { types, type Goods } from "../shared/freight.js";
import { recipes, type Plant, type Production } from "../shared/production.js";
import { route } from "../shared/delivery.js";
import { homeRoad } from "../shared/travel.js";
import { today } from "../shared/street.js";
import { wallet } from "../shared/market.js";
import { initialFund } from "../shared/work.js";
import { currentDay, rates } from "../shared/demand.js";
import { supply } from "../shared/market.js";
import { shelves } from "./stock.js";

export async function plants(db: PoolClient, hub: number): Promise<Plant[]> {
  const roads = types.map((g) => route(hub, g, 1).road);
  // Only missing plants receive an initial request. Later requests are created on depletion.
  await db.query(
    `INSERT INTO plant_stock(road,goods,qty,request)
 SELECT r,g,0,nextval('restock_ticket') FROM unnest($1::integer[],$2::text[]) AS t(r,g)
 WHERE NOT EXISTS(SELECT FROM plant_stock WHERE road=r AND goods=g) ORDER BY r ON CONFLICT DO NOTHING`,
    [roads, types],
  );
  const rows = await db.query(
    `SELECT s.road,s.goods,s.qty raw,s.request,m.stock,m.retail,(m.payroll+m.till)::float8 fund,
 b.ends::float8 AS end,
 (SELECT count(*)::int FROM delivery_orders o WHERE o.road=s.road AND o.received IS NULL) inbound,
 (SELECT count(*)::int FROM freight_loads f WHERE f.hub=$1 AND f.goods=s.goods AND f.sold IS NULL) pending
 FROM plant_stock s LEFT JOIN markets m ON m.road=s.road
 LEFT JOIN plant_batches b ON b.road=s.road AND b.finished IS NULL
 WHERE s.road BETWEEN $1-2 AND $1 ORDER BY s.road`,
    [hub],
  );
  return rows.rows.map((r) => ({
    goods: r.goods,
    road: r.road,
    raw: r.raw,
    request: r.request,
    end: r.end,
    inbound: r.inbound,
    pending: r.pending,
    price: rates(r.stock ?? supply, currentDay(r.retail, today(Date.now())))[
      recipes[r.goods as Goods].food
    ],
    stock: r.stock?.[recipes[r.goods as Goods].food] ?? 0,
    fund: r.fund ?? initialFund,
  }));
}

const wages = Object.fromEntries(types.map((g) => [g, recipes[g].wage]));
export async function startBatch(
  db: PoolClient,
  p: Player,
  now: number,
  clone: boolean,
  goods?: Goods,
): Promise<Player | undefined> {
  if (!p.unit || p.haul || p.production) return;
  const m = p.member,
    auto = goods === undefined;
  if (
    clone &&
    (p.repair?.clone ||
      !m?.trainedAt ||
      m.trainedAt > now ||
      m.duty ||
      !!m.auto !== auto)
  )
    return;
  const hub = Math.ceil(homeRoad(p) / 3) * 3;
  const stock = (
    await db.query(
      `SELECT road,goods,qty,raw_cost FROM plant_stock s WHERE road BETWEEN $1-2 AND $1 AND qty>0 AND ($2::text IS NULL OR goods=$2)
 AND NOT EXISTS(SELECT FROM markets m WHERE m.road=s.road AND m.payroll+m.till<($3::jsonb->>s.goods)::int)
 AND NOT EXISTS(SELECT FROM plant_batches WHERE road=s.road AND finished IS NULL)
 ORDER BY qty DESC,road LIMIT 1 FOR UPDATE SKIP LOCKED`,
      [hub, goods ?? null, wages],
    )
  ).rows[0];
  if (!stock) return;
  const production = await openMachine(
    db,
    stock,
    now,
    clone ? -p.unit : p.unit,
    clone,
  );
  if (!production) return;
  const end = production.end;
  const player = { ...p, production };
  if (auto && m?.auto) {
    const day = today(now);
    player.member = {
      ...m,
      auto: { next: end },
      daily: { day, count: 1 + (m.daily?.day === day ? m.daily.count : 0) },
    };
    if (p.depot)
      player.depot = {
        ...p.depot,
        notice: undefined,
        plants: await plants(db, p.depot.hub),
      };
  }
  return player;
}
export async function finishBatch(
  db: PoolClient,
  p: Player,
  now: number,
): Promise<Player> {
  const run = p.production!;
  const row = await closeMachine(
    db,
    run.id,
    run.clone ? -p.unit! : p.unit!,
    now,
  );
  const player = {
    ...p,
    coins: wallet(p) + row.wage,
    production: undefined,
    productionReceipt: run,
  };
  if (run.clone && p.member) {
    const m = p.member;
    player.member = {
      ...m,
      earned: m.earned + row.wage,
      auto: m.auto ? { next: now + 10000, reason: "rest" } : undefined,
    };
  }
  if (p.depot)
    player.depot = {
      ...p.depot,
      notice: undefined,
      plants: await plants(db, p.depot.hub),
    };
  return player;
}

export async function openMachine(
  db: PoolClient,
  stock: { road: number; goods: Goods; qty: number; raw_cost: string },
  now: number,
  worker: number,
  clone: boolean,
  citizen?: number,
) {
  const road: number = stock.road,
    kind: Goods = stock.goods,
    spec = recipes[kind],
    end = now + spec.seconds * 1000;
  // Recheck the machine after locking raw stock, even on a stale board.
  if (
    (
      await db.query(
        "SELECT FROM plant_batches WHERE road=$1 AND finished IS NULL",
        [road],
      )
    ).rowCount
  )
    return;
  await shelves(db, road, now);
  const reserved = await db.query(
    "UPDATE markets SET payroll=payroll-$2 WHERE road=$1 AND payroll+till>=$2",
    [road, spec.wage],
  );
  if (!reserved.rowCount) return;
  const rawCost = Math.round(Number(stock.raw_cost) / stock.qty);
  const result = await db.query(
    "UPDATE plant_stock SET qty=qty-1,raw_cost=raw_cost-$3,request=CASE WHEN qty=1 THEN nextval('restock_ticket') END WHERE road=$1 AND goods=$2 AND qty>0",
    [road, kind, rawCost],
  );
  if (!result.rowCount) throw Error("Missing plant input");
  const id = (
    await db.query(
      "INSERT INTO plant_batches(road,goods,worker,food,qty,wage,started,ends,raw_cost,citizen) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id",
      [
        road,
        kind,
        worker,
        spec.food,
        spec.qty,
        spec.wage,
        now,
        end,
        rawCost,
        citizen,
      ],
    )
  ).rows[0].id;
  const production: Production = {
    id,
    road,
    goods: kind,
    clone,
    start: now,
    end,
    food: spec.food,
    qty: spec.qty,
    wage: spec.wage,
  };
  return production;
}

export async function closeMachine(
  db: PoolClient,
  id: number,
  worker: number,
  now: number,
  citizen?: number,
) {
  const row = (
    await db.query(
      "UPDATE plant_batches SET finished=$3 WHERE id=$1 AND worker=$2 AND ends<=$3 AND citizen IS NOT DISTINCT FROM $4::int AND finished IS NULL RETURNING road,food,qty,wage,raw_cost",
      [id, worker, now, citizen],
    )
  ).rows[0];
  if (!row) throw Error("Plant payroll mismatch");
  const stock = await shelves(db, row.road, now);
  stock[row.food as Production["food"]] += row.qty;
  await db.query("UPDATE markets SET stock=$2,basis=basis+$3 WHERE road=$1", [
    row.road,
    stock,
    Number(row.raw_cost) + row.wage * 100,
  ]);
  return row;
}
