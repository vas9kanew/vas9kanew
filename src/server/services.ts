import type { PoolClient } from "pg";
import type { Player } from "../shared/layout.js";
import type { State } from "../shared/world.js";
import { lifeAt } from "../shared/life.js";
import { wallet } from "../shared/market.js";
import { roadNumber, today } from "../shared/street.js";
import { homeRoad } from "../shared/travel.js";
import {
  canDelegate,
  secondsFor,
  type ServiceCommand,
  type Ticket,
  type ServiceBoard,
} from "../shared/services.js";

// Each utility line is one funded contract. No duplicate ledger or replay of old bills.
export const serviceSchema = `
 ALTER TABLE housing_payments
 ADD COLUMN service_road integer GENERATED ALWAYS AS (coalesce((site-1)/2+1,(studio-1)/16+1)) STORED,
 ADD COLUMN mechanic integer, ADD COLUMN started bigint, ADD COLUMN ends bigint, ADD COLUMN repaired bigint,
 ADD CHECK ((mechanic IS NULL AND started IS NULL AND ends IS NULL AND repaired IS NULL)
 OR (mechanic IS NOT NULL AND started IS NOT NULL AND ends IS NOT NULL AND ends>started AND (repaired IS NULL OR repaired>=ends)));
 CREATE INDEX service_queue ON housing_payments(service_road,id) WHERE repaired IS NULL;
 CREATE INDEX service_history ON housing_payments(service_road,repaired DESC,id DESC) WHERE repaired IS NOT NULL;
 CREATE UNIQUE INDEX service_worker ON housing_payments(mechanic) WHERE mechanic IS NOT NULL AND repaired IS NULL;
 DROP INDEX room_schedule;
 CREATE INDEX room_schedule ON rooms ((LEAST((player#>>'{member,auto,next}')::bigint,(player#>>'{haul,end}')::bigint,(player#>>'{production,end}')::bigint,(player#>>'{repair,end}')::bigint)));`;
const fields = "id,site,service_road AS road,utilities AS wage";
async function board(db: PoolClient, road: number): Promise<ServiceBoard> {
  const result = await db.query<ServiceBoard>(
    `
 SELECT $1::int AS road, count(*) FILTER (WHERE mechanic IS NULL)::int AS available,
 coalesce(sum(utilities) FILTER (WHERE mechanic IS NULL),0)::int AS fund,
 count(mechanic)::int AS active, coalesce(sum(utilities) FILTER (WHERE mechanic IS NOT NULL),0)::int AS reserved,
 coalesce((SELECT json_agg(j ORDER BY id) FROM (SELECT ${fields} FROM housing_payments WHERE service_road=$1 AND repaired IS NULL AND mechanic IS NULL ORDER BY id LIMIT 6) j),'[]') AS jobs,
 (SELECT row_to_json(r) FROM (SELECT ${fields} FROM housing_payments WHERE service_road=$1 AND repaired IS NOT NULL ORDER BY repaired DESC,id DESC LIMIT 1) r) AS last
 FROM housing_payments WHERE service_road=$1 AND repaired IS NULL`,
    [road],
  );
  return result.rows[0];
}
// The owner's room is already locked. Only the first claimant can reserve a receipt.
export async function claim(
  db: PoolClient,
  p: Player,
  now: number,
  clone: boolean,
  id?: number,
): Promise<Player | undefined> {
  const auto = id === undefined;
  if (!p.unit || p.repair || (clone && !canDelegate(p, now, auto))) return;
  const road = clone ? homeRoad(p) : roadNumber(p);
  const job = (
    await db.query<Ticket>(
      `SELECT ${fields} FROM housing_payments
 WHERE service_road=$1 AND mechanic IS NULL AND repaired IS NULL ${auto ? "ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED" : "AND id=$2 FOR UPDATE"}`,
      auto ? [road] : [road, id],
    )
  ).rows[0];
  if (!job) return;
  const end = now + secondsFor(job.wage) * 1000;
  await db.query(
    "UPDATE housing_payments SET mechanic=$2,started=$3,ends=$4 WHERE id=$1",
    [job.id, clone ? -p.unit : p.unit, now, end],
  );
  const player = { ...p, repair: { ...job, clone, start: now, end } };
  if (auto && p.member?.auto) {
    const day = today(now),
      m = p.member;
    player.member = {
      ...m,
      auto: { next: end },
      daily: { day, count: 1 + (m.daily?.day === day ? m.daily.count : 0) },
    };
  }
  return player;
}
export async function services(
  db: PoolClient,
  state: State,
  c: ServiceCommand & { revision: number },
  now = Date.now(),
) {
  const p = state.player;
  if (
    !p?.unit ||
    state.revision !== c.revision ||
    p.shift ||
    p.until > now ||
    (p.trip?.end ?? 0) > now ||
    lifeAt(p.life, now).sleepUntil > now
  )
    return null;
  const booked =
    c.type === "repair" ? await claim(db, p, now, c.clone, c.id) : undefined;
  const report = await board(db, roadNumber(p));
  if (c.type === "repair" && !booked) report.error = true;
  return {
    type: "playerChanged" as const,
    revision: state.revision + 1,
    player: { ...(booked ?? p), services: report },
  };
}
export async function completeRepair(
  db: PoolClient,
  p: Player,
  now: number,
): Promise<Player> {
  const job = p.repair!;
  const paid = await db.query(
    "UPDATE housing_payments SET repaired=$3 WHERE id=$1 AND mechanic=$2 AND ends<=$3 AND repaired IS NULL RETURNING utilities",
    [job.id, job.clone ? -p.unit! : p.unit, now],
  );
  if (paid.rows[0]?.utilities !== job.wage)
    throw Error("Service payroll mismatch");
  const player = {
    ...p,
    coins: wallet(p) + job.wage,
    repair: undefined,
    repairReceipt: job,
  };
  if (job.clone && p.member) {
    const m = p.member;
    player.member = {
      ...m,
      earned: m.earned + job.wage,
      auto: m.auto ? { next: now + 10000, reason: "rest" as const } : undefined,
    };
  }
  return player;
}
