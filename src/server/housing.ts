import type { PoolClient } from "pg";
import { wallet } from "../shared/market.js";
import type { Player } from "../shared/layout.js";
import { tariff, term, type Listing } from "../shared/housing.js";

export async function listings(db: PoolClient) {
  return (
    await db.query<Listing>(`SELECT s.id,s.plan,s.builder=0 AS city,
 s.floors*s.sections*4-occupancy.n AS free
 FROM sites s CROSS JOIN LATERAL
 (SELECT count(*)::int AS n FROM leases WHERE site=s.id) occupancy
 WHERE s.ready=0 AND s.listed AND s.plan>=900500
 AND s.floors*s.sections*4>occupancy.n
 ORDER BY (builder=0) DESC,s.id DESC LIMIT 6`)
  ).rows;
}
// Caller holds the room and building locks, in that order.
export async function charge(
  db: PoolClient,
  p: Player,
  mine: boolean,
  now: number,
) {
  const { rent, utilities, total } = tariff(p.plan!, mine);
  if (wallet(p) < total) return;
  const site = p.lease!.site,
    until = now + term;
  const { rows } = await db.query(
    "INSERT INTO housing_payments(tenant,site,rent,utilities,paid_at) VALUES($1,$2,$3,$4,$5) RETURNING id",
    [p.unit, site, rent, utilities, now],
  );
  if (rent)
    await db.query("UPDATE sites SET income=income+$2 WHERE id=$1", [
      site,
      rent,
    ]);
  return {
    ...p,
    coins: wallet(p) - total,
    payment: { site, rent, utilities, until, id: rows[0].id },
  };
}
