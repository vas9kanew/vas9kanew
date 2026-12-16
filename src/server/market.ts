import { replenish } from "./stock.js";
import type { PoolClient } from "pg";
import type { State } from "../shared/world.js";
import {
  cost,
  supply,
  validBasket,
  wallet,
  type Trade,
  type Stock,
  type Quote,
} from "../shared/market.js";
import { by, market, onStreet, roadNumber, today } from "../shared/street.js";
import { gear, coolerLimit } from "../shared/gear.js";
import { lifeAt } from "../shared/life.js";

// Always lock the player (storage.apply) before the market.
export async function trade(
  db: PoolClient,
  state: State,
  c: Trade & { revision: number },
  now = Date.now(),
) {
  const p = state.player;
  if (
    !p?.unit ||
    state.revision !== c.revision ||
    !onStreet(p) ||
    !by(p, market) ||
    p.until > now ||
    lifeAt(p.life, now).sleepUntil > now
  )
    return null;
  const road = roadNumber(p),
    day = today(now),
    revision = state.revision + 1;
  if (c.type === "buy" && (!validBasket(c.items) || c.road !== road))
    return null;
  await db.query(
    "INSERT INTO markets(road,day,stock) VALUES($1,$2,$3) ON CONFLICT(road) DO NOTHING",
    [road, day, supply],
  );
  const row = (
    await db.query<{ day: number; stock: Stock }>(
      "SELECT day,stock FROM markets WHERE road=$1 FOR UPDATE",
      [road],
    )
  ).rows[0];
  if (row.day > day) return null;
  const stock = row.day === day ? row.stock : replenish(row.stock);
  if (row.day < day)
    await db.query("UPDATE markets SET day=$2,stock=$3 WHERE road=$1", [
      road,
      day,
      stock,
    ]);
  const quote: Quote = { road, day, stock, revision, result: "open" };
  const player = { ...p, quote, path: undefined, until: 0 };
  const event = { type: "playerChanged" as const, revision, player };
  if (c.type === "browse") return event;
  const g = gear(p),
    total = cost(c.items),
    balance = wallet(p),
    next = { ...stock };
  if (c.day !== day) quote.result = "expired";
  else if (g.cooler.length + c.items.length > coolerLimit)
    quote.result = "full";
  else if (total > balance) quote.result = "funds";
  else if (c.items.some((id) => --next[id] < 0)) quote.result = "stock";
  else {
    await db.query("UPDATE markets SET stock=$2,till=till+$3 WHERE road=$1", [
      road,
      next,
      total,
    ]);
    const receipt = await db.query(
      "INSERT INTO sales(buyer,revision,road,items,total,balance,paid_at) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
      [
        p.unit,
        revision,
        road,
        JSON.stringify(c.items),
        total,
        balance - total,
        now,
      ],
    );
    player.coins = balance - total;
    player.receipt = {
      number: receipt.rows[0].id,
      road,
      items: c.items,
      total,
      at: now,
    };
    player.gear = { ...g, cooler: [...g.cooler, ...c.items] };
    quote.result = "sold";
    quote.stock = next;
  }
  return event;
}
