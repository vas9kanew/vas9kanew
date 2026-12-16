import type { PoolClient } from "pg";
import { today } from "../shared/street.js";
import { supply, type Stock } from "../shared/market.js";
export const replenish = (old: Stock): Stock => ({
  ...supply,
  soup: old.soup ?? 0,
  chocolate: old.chocolate ?? 0,
  latte: old.latte ?? 0,
});
export async function shelves(
  db: PoolClient,
  road: number,
  now: number,
): Promise<Stock> {
  const day = today(now);
  await db.query(
    "INSERT INTO markets(road,day,stock) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
    [road, day, supply],
  );
  const row = (
    await db.query("SELECT stock,day FROM markets WHERE road=$1 FOR UPDATE", [
      road,
    ])
  ).rows[0];
  if (row.day < day) {
    const next = replenish(row.stock);
    await db.query("UPDATE markets SET day=$2,stock=$3 WHERE road=$1", [
      road,
      day,
      next,
    ]);
    return next;
  }
  return row.stock;
}
