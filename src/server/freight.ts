import { plants, startBatch } from "./production.js";
import { publish, dispatch, board } from "./delivery.js";
import type { PoolClient } from "pg";
import type { State } from "../shared/world.js";
import {
  cargo,
  slots,
  dailyCrates,
  type Freight,
  type Depot,
  type Load,
} from "../shared/freight.js";
import { homeRoad } from "../shared/travel.js";
import { wallet } from "../shared/market.js";
import { today } from "../shared/street.js";
import { lifeAt } from "../shared/life.js";

// Room already locked by storage.apply. The home line shares one terminal.
// Each booking reserves both supply and a wholesale buyer at the quoted price.
export async function freight(
  db: PoolClient,
  state: State,
  c: Freight & { revision: number },
  now = Date.now(),
) {
  const p = state.player;
  if (
    !p?.unit ||
    state.revision !== c.revision ||
    p.until > now ||
    p.shift ||
    lifeAt(p.life, now).sleepUntil > now ||
    (p.trip?.end ?? 0) > now
  )
    return null;
  const day = today(now),
    hub = Math.ceil(homeRoad(p) / 3) * 3,
    owner = p.unit;
  await db.query(
    "INSERT INTO freight_supply(hub,day,remaining) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
    [
      hub,
      day,
      Object.fromEntries(Object.entries(cargo).map(([k, v]) => [k, v.limit])),
    ],
  );
  const remaining: Depot["remaining"] = (
    await db.query(
      "SELECT remaining FROM freight_supply WHERE hub=$1 AND day=$2" +
        (c.action === "order" ? " FOR UPDATE" : ""),
      [hub, day],
    )
  ).rows[0].remaining;
  const fields =
    "id,hub,goods,qty,paid,bid,departed::float8 AS start,due::float8 AS due";
  const loads: Load[] = (
    await db.query(
      `SELECT ${fields} FROM freight_loads WHERE owner=$1 AND sold IS NULL ORDER BY due,id`,
      [owner],
    )
  ).rows;
  const used = (
    await db.query(
      "SELECT coalesce(sum(qty),0)::int AS n FROM freight_loads WHERE owner=$1 AND day=$2",
      [owner, day],
    )
  ).rows[0].n;
  const depot: Depot = { hub, day, remaining, loads, used };
  let player = p;
  let balance = wallet(p);
  if (c.action === "order") {
    const { qty, goods } = c,
      spec = cargo[goods],
      paid = (spec.price + spec.fee) * qty;
    if (c.day !== day || c.hub !== hub) depot.notice = "expired";
    else if (used + qty > dailyCrates) depot.notice = "limit";
    else if (loads.reduce((sum, x) => sum + x.qty, 0) + qty > slots)
      depot.notice = "full";
    else if (remaining[goods] < qty) depot.notice = "soldout";
    else if (balance < paid) depot.notice = "funds";
    else {
      remaining[goods] -= qty;
      await db.query(
        "UPDATE freight_supply SET remaining=$3 WHERE hub=$1 AND day=$2",
        [hub, day, remaining],
      );
      const load = (
        await db.query(
          `INSERT INTO freight_loads(owner,hub,day,goods,qty,paid,bid,departed,due) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING ${fields}`,
          [
            owner,
            hub,
            day,
            goods,
            qty,
            paid,
            spec.bid * qty,
            now,
            now + spec.seconds * 1000,
          ],
        )
      ).rows[0];
      loads.push(load);
      depot.used += qty;
      balance -= paid;
      depot.notice = "sent";
    }
  } else if (c.action === "sell") {
    const index = loads.findIndex((x) => x.id === c.id);
    if (index < 0) depot.notice = "expired";
    else if (loads[index].due > now) depot.notice = "wait";
    else {
      const result = await db.query(
        "UPDATE freight_loads SET sold=$3 WHERE id=$1 AND owner=$2 AND due<=$3 AND sold IS NULL RETURNING bid",
        [c.id, owner, now],
      );
      if (result.rowCount !== 1) throw Error("Freight settlement mismatch");
      balance += result.rows[0].bid;
      await publish(db, loads[index]);
      loads.splice(index, 1);
      depot.notice = "sold";
    }
  }
  if (c.action === "dispatch") {
    const start = await dispatch(db, p, now, c.clone, c.id);
    if (start) player = start;
    else depot.notice = "taken";
  }
  if (c.action === "produce") {
    const active = await startBatch(db, p, now, c.clone, c.goods);
    if (active) player = active;
    else depot.notice = "unavailable";
  }
  depot.plants = await plants(db, hub);
  depot.routes = await board(db, hub);
  depot.last = (
    await db.query(
      `SELECT ${fields} FROM freight_loads WHERE owner=$1 AND sold IS NOT NULL ORDER BY sold DESC,id DESC LIMIT 1`,
      [owner],
    )
  ).rows[0];
  return {
    type: "playerChanged" as const,
    revision: state.revision + 1,
    player: { ...player, coins: balance, depot },
  };
}
