import type { PoolClient } from "pg";
import { wallet } from "../shared/market.js";
import type { Player } from "../shared/layout.js";
import { tariff, term, type Listing } from "../shared/housing.js";

export async function listings(
  db: PoolClient,
  page = 0,
  priority = 0,
  preferred = 0,
) {
  const offset = page * 6;
  const sites = (
    await db.query<Listing>(
      `SELECT s.id,s.plan,s.builder=0 AS city,
 s.floors*s.sections*4-occupancy.n AS free
 FROM sites s CROSS JOIN LATERAL
 (SELECT count(*)::int AS n FROM leases WHERE site=s.id) occupancy
 WHERE s.ready=0 AND s.listed AND s.plan>=900500
 AND s.floors*s.sections*4>occupancy.n
 ORDER BY (s.id=$2) DESC,(builder=0) DESC,s.id DESC LIMIT 7 OFFSET $1`,
      [offset, priority],
    )
  ).rows;
  const units = (
    await db.query(
      "SELECT address FROM released_studios WHERE tenant IS NULL ORDER BY (address=$2) DESC,address DESC LIMIT 7 OFFSET $1",
      [offset, preferred],
    )
  ).rows;
  return {
    listings: sites.slice(0, 6),
    studios: units.slice(0, 6).map((r) => r.address as number),
    page,
    more: units.length > 6 || sites.length > 6,
  };
}
export async function releaseStudio(db: PoolClient, p: Player) {
  if (p.lease) return;
  const address = p.studioUnit ?? p.unit;
  if (p.studioPaid)
    await db.query(
      "UPDATE released_studios SET tenant=NULL WHERE address=$1 AND tenant=$2",
      [address, p.unit],
    );
  else
    await db.query("INSERT INTO released_studios(address) VALUES($1)", [
      address,
    ]);
}
export async function reclaim(db: PoolClient, p: Player) {
  if (p.studioPaid) await releaseStudio(db, p);
  const row = await db.query(
    "DELETE FROM released_studios WHERE address=$1 AND tenant IS NULL",
    [p.unit],
  );
  // Never displace another tenant. A replacement uses the same unique address sequence as onboarding.
  return row.rowCount
    ? p.unit
    : ((await db.query("SELECT nextval('apartment_unit')::int AS id")).rows[0]
        .id as number);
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
  const site = p.lease?.site ?? 0,
    until = now + term;
  const { rows } = await db.query(
    "INSERT INTO housing_payments(tenant,site,rent,utilities,paid_at,studio) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
    [p.unit, site || null, rent, utilities, now, site ? null : p.studioUnit],
  );
  if (rent && site)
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
