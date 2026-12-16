import { plants } from "./production.js";
import type { PoolClient } from "pg";
import type { Player } from "../shared/layout.js";
import type { Load } from "../shared/freight.js";
import { route, type Job, type RouteBoard } from "../shared/delivery.js";
import { homeRoad } from "../shared/travel.js";
import { wallet } from "../shared/market.js";
import { today } from "../shared/street.js";

export async function publish(db: PoolClient, load: Load) {
  const { road, fee, seconds } = route(load.hub, load.goods, load.qty);
  await db.query(
    "INSERT INTO delivery_orders(load,hub,road,fee,seconds) VALUES($1,$2,$3,$4,$5)",
    [load.id, load.hub, road, fee, seconds],
  );
}
const openJobs = `SELECT o.load AS id,o.hub,o.road,o.fee,o.seconds,l.goods,l.qty FROM delivery_orders o JOIN freight_loads l ON l.id=o.load WHERE o.hub=$1 AND o.worker IS NULL`;
export async function board(db: PoolClient, hub: number): Promise<RouteBoard> {
  const jobs = (await db.query(openJobs + " ORDER BY o.load LIMIT 8", [hub]))
    .rows;
  const received: RouteBoard["received"] = { salt: 0, cocoa: 0, coffee: 0 };
  for (const row of (
    await db.query(
      "SELECT goods,qty FROM plant_stock WHERE road BETWEEN $1 AND $2",
      [hub - 2, hub],
    )
  ).rows)
    received[row.goods as keyof typeof received] = row.qty;
  return { jobs, received };
}
// Lock one job only after the courier's room. An unattended clone skips busy rows.
export async function dispatch(
  db: PoolClient,
  p: Player,
  now: number,
  clone: boolean,
  id?: number,
): Promise<Player | undefined> {
  if (!p.unit || p.haul || p.production) return;
  const m = p.member,
    auto = id === undefined;
  if (
    clone &&
    (p.repair?.clone ||
      !m?.trainedAt ||
      m.trainedAt > now ||
      m.duty ||
      auto !== !!m.auto)
  )
    return;
  const hub = Math.ceil(homeRoad(p) / 3) * 3;
  const job: Job | undefined = (
    await db.query(
      openJobs +
        (auto
          ? " ORDER BY o.load LIMIT 1 FOR UPDATE OF o SKIP LOCKED"
          : " AND o.load=$2 FOR UPDATE OF o"),
      auto ? [hub] : [hub, id],
    )
  ).rows[0];
  if (!job) return;
  const end = now + job.seconds * 1000;
  const booked = await db.query(
    "UPDATE delivery_orders SET worker=$2,started=$3,ends=$4 WHERE load=$1 AND worker IS NULL",
    [job.id, clone ? -p.unit : p.unit, now, end],
  );
  if (!booked.rowCount) return;
  const player = { ...p, haul: { ...job, clone, start: now, end } };
  if (auto && m?.auto) {
    const day = today(now);
    player.member = {
      ...m,
      auto: { next: end },
      daily: { day, count: 1 + (m.daily?.day === day ? m.daily.count : 0) },
    };
    if (player.depot)
      player.depot = {
        ...player.depot,
        notice: undefined,
        routes: await board(db, hub),
      };
  }
  return player;
}
export async function arrive(
  db: PoolClient,
  p: Player,
  now: number,
): Promise<Player> {
  const r = p.haul!;
  const settled = await db.query(
    `UPDATE delivery_orders o SET received=$3 FROM freight_loads l WHERE o.load=l.id AND o.load=$1 AND o.worker=$2 AND o.ends<=$3 AND o.received IS NULL RETURNING o.road,o.fee,l.goods,l.qty,l.bid`,
    [r.id, r.clone ? -p.unit! : p.unit, now],
  );
  if (settled.rowCount !== 1) throw Error("Delivery receipt mismatch");
  const { road, fee, goods, qty } = settled.rows[0];
  await db.query(
    "INSERT INTO plant_stock(road,goods,qty,raw_cost) VALUES($1,$2,$3,$4) ON CONFLICT(road,goods) DO UPDATE SET qty=plant_stock.qty+excluded.qty,request=NULL,raw_cost=plant_stock.raw_cost+excluded.raw_cost",
    [road, goods, qty, 100 * (fee + settled.rows[0].bid)],
  );
  const player = {
    ...p,
    coins: wallet(p) + fee,
    haul: undefined,
    deliveryReceipt: r,
  };
  if (r.clone && p.member) {
    const m = p.member;
    player.member = {
      ...m,
      earned: m.earned + fee,
      auto: m.auto ? { next: now + 10000, reason: "rest" } : undefined,
    };
  }
  if (p.depot)
    player.depot = {
      ...p.depot,
      notice: undefined,
      plants: await plants(db, p.depot.hub),
      routes: await board(db, p.depot.hub),
    };
  return player;
}
