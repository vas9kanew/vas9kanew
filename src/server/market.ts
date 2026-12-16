import { interval, staples } from "../shared/balance/policy.js";
import { checkout, pricing } from "./retail.js";
import { marketRow } from "./stock.js";
import type { PoolClient } from "pg";
import type { State } from "../shared/world.js";
import {
  cost,
  validBasket,
  wallet,
  type Trade,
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
  const row = await marketRow(db, road, now, c.type === "browse");
  if (row.day > day) return null;
  const { stock } = row;
  const rates = pricing(row);
  const quote: Quote = {
    rates: rates.rates,
    road,
    day,
    stock,
    revision,
    result: "open",
  };
  // The relief window belongs to a district and a specific product. A fresh
  // quote, two tabs, or a round trip must not clear the allowance.
  const limited = staples.filter((k) => row.aid[k] + interval > now);
  if (limited.length) {
    const records = (
      await db.query(
        "SELECT items,paid_at FROM sales WHERE buyer=$1 AND road=$2 AND paid_at>=$3",
        [p.unit, road, now - interval],
      )
    ).rows;
    quote.limits = Object.fromEntries(
      limited.map((k) => [
        k,
        records.some(
          (r) => Number(r.paid_at) >= row.aid[k] && r.items.includes(k),
        )
          ? 0
          : 1,
      ]),
    );
  }
  const player = { ...p, quote, path: undefined, until: 0 };
  const event = { type: "playerChanged" as const, revision, player };
  if (c.type === "browse") return event;
  const g = gear(p),
    total = cost(c.items, rates.rates),
    balance = wallet(p),
    next = { ...stock };
  if (c.day !== day) quote.result = "expired";
  else if (g.cooler.length + c.items.length > coolerLimit)
    quote.result = "full";
  else if (
    p.quote?.rates &&
    p.quote.road === road &&
    c.items.some((id) => p.quote!.rates![id] !== rates.rates[id]) &&
    !c.items.some((id) => stock[id] === 0)
  )
    quote.result = "price";
  else if (
    limited.some(
      (k) => c.items.filter((x) => x === k).length > quote.limits![k]!,
    )
  )
    quote.result = "limit";
  else if (total > balance) quote.result = "funds";
  else if (c.items.some((id) => --next[id] < 0)) quote.result = "stock";
  else {
    await checkout(db, road, stock, rates, "players", c.items);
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
