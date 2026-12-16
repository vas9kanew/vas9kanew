import type { PoolClient } from "pg";
import { today } from "../shared/street.js";
import { supply, type Stock } from "../shared/market.js";
export const replenish = (old: Stock): Stock => ({
  ...supply,
  oats: old.oats,
  berries: old.berries,
  vegetables: old.vegetables,
  soup: old.soup ?? 0,
  chocolate: old.chocolate ?? 0,
  latte: old.latte ?? 0,
});

type Row = {
  stock: Stock;
  day: number;
  basis: string;
  fund: number;
  aid: Record<string, number>;
  retail: import("../shared/demand.js").Ledger | null;
};
// A reader gets one committed version of stock and sales. Writers and
// day rollover always recheck the current row under an exclusive lock.
export async function marketRow(
  db: PoolClient,
  road: number,
  now: number,
  readOnly = false,
): Promise<Row> {
  const day = today(now);
  const query =
    "SELECT day,stock,retail,basis,aid,(payroll+till)::float8 AS fund FROM markets WHERE road=$1";
  const read = async (lock: boolean) =>
    (await db.query<Row>(query + (lock ? " FOR UPDATE" : ""), [road])).rows[0];
  let row = await read(!readOnly);
  if (!row) {
    await db.query(
      "INSERT INTO markets(road,day,stock) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
      [road, day, supply],
    );
    row = await read(true);
  } else if (readOnly && row.day < day) row = await read(true);
  if (row.day < day) {
    row.stock = replenish(row.stock);
    row.day = day;
    await db.query("UPDATE markets SET day=$2,stock=$3 WHERE road=$1", [
      road,
      day,
      row.stock,
    ]);
  }
  return row;
}
export async function shelves(
  db: PoolClient,
  road: number,
  now: number,
): Promise<Stock> {
  return (await marketRow(db, road, now)).stock;
}
