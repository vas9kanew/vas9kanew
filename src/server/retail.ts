import type { PoolClient } from "pg";
import {
  currentDay,
  rates,
  type Ledger,
  type Retail,
} from "../shared/demand.js";
import type { Food } from "../shared/food.js";
import { localStock, type Stock } from "../shared/market.js";
import { today } from "../shared/street.js";
import { shelves } from "./stock.js";

// All callers hold the market row lock from shelves or trade.
export async function pricing(
  db: PoolClient,
  road: number,
  now: number,
  stock: Stock,
) {
  const { retail, basis } = (
    await db.query("SELECT retail,basis FROM markets WHERE road=$1", [road])
  ).rows[0];
  const ledger = currentDay(retail, today(now));
  return { ledger, rates: rates(stock, ledger), basis: Number(basis) };
}
export async function retailReport(
  db: PoolClient,
  road: number,
  now: number,
): Promise<Retail> {
  const stock = await shelves(db, road, now);
  const { ledger, rates } = await pricing(db, road, now, stock);
  return { road, stock, ledger, rates };
}
export async function checkout(
  db: PoolClient,
  road: number,
  stock: Stock,
  quote: { ledger: Ledger; rates: Stock; basis: number },
  buyer: "players" | "residents" | "clones",
  items: Food[],
  missed?: Food,
) {
  const { ledger, rates } = quote;
  let basis = quote.basis,
    total = 0;
  const line = (id: Food) =>
    (ledger.items[id] ??= { sold: 0, income: 0, missed: 0, cost: 0 });
  if (missed) line(missed).missed++;
  for (const id of items) {
    if (!(stock[id] > 0)) throw Error("Invalid shop stock");
    const entry = line(id);
    if (Object.hasOwn(localStock, id)) {
      const cost = Math.round(basis / stock[id]);
      basis -= cost;
      entry.cost += cost;
    }
    stock[id]--;
    entry.sold++;
    entry.income += rates[id];
    total += rates[id];
  }
  ledger[buyer] += items.length;
  await db.query(
    "UPDATE markets SET stock=$2,till=till+$3,retail=$4,basis=$5 WHERE road=$1",
    [road, stock, total, ledger, basis],
  );
  return total;
}
