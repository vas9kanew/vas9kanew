import type { PoolClient } from "pg";
import {
  currentDay,
  rates,
  type Ledger,
  type Retail,
} from "../shared/demand.js";
import type { Food } from "../shared/food.js";
import { localStock, type Stock } from "../shared/market.js";

import { marketRow } from "./stock.js";

export function pricing(row: Awaited<ReturnType<typeof marketRow>>) {
  const ledger = currentDay(row.retail, row.day);
  return { ledger, rates: rates(row.stock, ledger), basis: Number(row.basis) };
}
export async function retailReport(
  db: PoolClient,
  road: number,
  now: number,
): Promise<Retail> {
  const row = await marketRow(db, road, now, true);
  const { ledger, rates } = pricing(row);
  return { road, stock: row.stock, ledger, rates };
}
// All writers hold the market row lock until the owner transaction commits.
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
