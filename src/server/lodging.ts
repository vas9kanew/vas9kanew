import { record, type Diary } from "../shared/day.js";
import { retailReport } from "./retail.js";
import type { PoolClient } from "pg";
import { slot } from "../shared/estate.js";
import { term } from "../shared/housing.js";
import {
  minimumCash,
  studioPrice,
  type Rental,
  type Outcome,
} from "../shared/lodging.js";

type Tenant = {
  resident: number;
  home: number;
  work: number;
  member: { diary?: Diary; cash: number; spent?: number; rental?: Rental };
};

// Caller holds city_clones FOR UPDATE. Site ids are locked in ascending
// order before checking leases, just like player move-in in estate.ts.
export async function rentStudio(
  db: PoolClient,
  row: Tenant,
  now: number,
): Promise<Outcome> {
  const { home, work, member: m } = row;
  if (m.rental) return "occupied";
  if (m.cash < minimumCash(home, work)) return "budget";
  const sites = (
    await db.query(
      `SELECT id,floors,sections,builder FROM sites WHERE id BETWEEN $1 AND $2
   AND listed AND ready=0 AND plan>=900500 ORDER BY id FOR UPDATE`,
      [home * 2 - 1, home * 2],
    )
  ).rows;
  // Prefer a player-built house when there is a choice.
  for (const s of sites.sort(
    (a, b) => Number(!a.builder) - Number(!b.builder),
  )) {
    const taken = new Set(
      (
        await db.query("SELECT slot FROM leases WHERE site=$1", [s.id])
      ).rows.map((r) => r.slot),
    );
    for (let floor = 1; floor <= s.floors; floor++)
      for (let section = 1; section <= s.sections; section++) {
        const unit = slot(section, floor, 0);
        if (taken.has(unit)) continue;
        await db.query(
          "INSERT INTO leases(tenant,site,slot) VALUES($1,$2,$3)",
          [-row.resident, s.id, unit],
        );
        await bill(
          db,
          row,
          { site: s.id, floor, section, until: now + term },
          now,
        );
        return "moved";
      }
  }
  return "full";
}
async function bill(db: PoolClient, row: Tenant, rental: Rental, now: number) {
  const { rent, utilities, total } = studioPrice;
  await db.query(
    "INSERT INTO housing_payments(tenant,site,rent,utilities,paid_at) VALUES($1,$2,$3,$4,$5)",
    [-row.resident, rental.site, rent, utilities, now],
  );
  await db.query("UPDATE sites SET income=income+$2 WHERE id=$1", [
    rental.site,
    rent,
  ]);
  const m = row.member;
  m.cash -= total;
  m.spent = (m.spent ?? 0) + total;
  m.rental = rental;
}
export async function renew(db: PoolClient, row: Tenant, now: number) {
  const m = row.member,
    r = m.rental!;
  const site = (
    await db.query("SELECT listed FROM sites WHERE id=$1 FOR UPDATE", [r.site])
  ).rows[0];
  if (site?.listed && m.cash >= minimumCash(row.home, row.work)) {
    await bill(db, row, { ...r, until: now + term }, now);
    m.diary = record(m.diary, {
      at: now,
      kind: "renew",
      delta: -studioPrice.total,
    });
  } else {
    await db.query("DELETE FROM leases WHERE tenant=$1 AND site=$2", [
      -row.resident,
      r.site,
    ]);
    delete m.rental;
    m.diary = record(m.diary, { at: now, kind: "dorm", delta: 0 });
  }
  await save(db, row);
}
async function save(db: PoolClient, row: Tenant) {
  await db.query(
    "UPDATE city_clones SET member=$2,rent_due=$3 WHERE resident=$1",
    [row.resident, row.member, row.member.rental?.until ?? null],
  );
}
export async function recommend(
  db: PoolClient,
  road: number,
  room: number,
  now: number,
) {
  const row = (
    await db.query<Tenant>(
      "SELECT resident,home,work,member FROM city_clones WHERE home=$1 AND room=$2 FOR UPDATE",
      [road, room],
    )
  ).rows[0];
  // Lock order on rollover: resident, market, then buildings.
  const retail = await retailReport(db, road, now);
  if (!row) return { retail, outcome: "full" as const };
  const outcome = await rentStudio(db, row, now);
  if (outcome === "moved") {
    row.member.diary = record(row.member.diary, {
      at: now,
      kind: "home",
      delta: -studioPrice.total,
    });
    await save(db, row);
  }
  return { retail, outcome };
}

// In mixed buildings door 0 is the only studio on each landing.
export async function vacancies(db: PoolClient, road: number): Promise<number> {
  return (
    await db.query(
      `SELECT COALESCE(sum(s.floors*s.sections-(SELECT count(*) FROM leases l WHERE l.site=s.id AND l.slot%100=1)),0)::int AS free
 FROM sites s WHERE s.id BETWEEN $1 AND $2 AND s.listed AND s.ready=0 AND s.plan>=900500`,
      [road * 2 - 1, road * 2],
    )
  ).rows[0].free;
}
