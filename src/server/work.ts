import { reviewShift, standing } from "../shared/relief.js";
import { openings } from "../shared/exchange.js";
import type { PoolClient } from "pg";
import type { State } from "../shared/world.js";
import { roles, isRole, type Work, type Board } from "../shared/work.js";
import { onStreet, market, by, roadNumber, today } from "../shared/street.js";
import { wallet, supply } from "../shared/market.js";
import { lifeAt } from "../shared/life.js";

export async function work(
  db: PoolClient,
  state: State,
  c: Work & { revision: number },
  now = Date.now(),
  crewStart?: number,
  arrival?: number,
) {
  const p = state.player;
  if (
    !p?.unit ||
    state.revision !== c.revision ||
    (crewStart === undefined
      ? !onStreet(p) || !by(p, market)
      : c.type !== "startShift") ||
    p.until > now ||
    (crewStart === undefined && lifeAt(p.life, now).sleepUntil > now)
  )
    return null;
  const road = roadNumber(p),
    revision = state.revision + 1;
  const player = { ...p, path: undefined, until: 0 };
  const event = { type: "playerChanged" as const, revision, player };
  if (c.type === "finishShift") {
    const s = p.shift;
    if (!s || s.id !== c.id || s.ends > now || s.road !== road) return null;
    const result = await db.query(
      "UPDATE shifts SET paid_at=$3 WHERE id=$1 AND worker=$2 AND paid_at IS NULL AND released_at IS NULL AND ends_at<=$3 RETURNING wage",
      [s.id, p.unit, now],
    );
    if (result.rowCount !== 1 || result.rows[0].wage !== s.wage)
      throw Error("Payroll mismatch");
    player.coins = wallet(p) + s.wage;
    if (s.retail) player.retailRecord = reviewShift(p.retailRecord, road, 1);
    player.career = {
      paidAt: now,
      experience: (p.career?.experience ?? 0) + 1,
      earned: (p.career?.earned ?? p.retailRecord?.partial ?? 0) + s.wage,
      last: s,
    };
    delete player.shift;
    return event;
  }
  if (p.shift) return null;
  // Lock the worker first, then the shop, just like a purchase.
  await db.query(
    "INSERT INTO markets(road,day,stock) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
    [road, today(now), supply],
  );
  const { fund } = (
    await db.query(
      "SELECT payroll+till AS fund FROM markets WHERE road=$1 FOR UPDATE",
      [road],
    )
  ).rows[0];
  const board: Board = {
    fund: Number(fund),
    free: { pack: roles.pack.slots, till: roles.till.slots },
  };
  const started = crewStart ?? arrival ?? now;
  const bookings = await retailBookings(db, road, started);
  for (const role of ["pack", "till"] as const)
    board.free[role] = openings(bookings, role, started);
  player.board = board;
  if (c.type === "vacancies") return event;
  if (!isRole(c.role)) return null;
  const job = roles[c.role];
  if (
    ((crewStart === undefined ? p.career : p.member)?.experience ?? 0) <
    job.required
  )
    board.error = "skill";
  else if (
    c.role === "till" &&
    standing(
      crewStart === undefined ? p.retailRecord : p.member?.retailRecord,
      road,
    ).recovery
  )
    board.error = "trust";
  else if (board.free[c.role] <= 0) board.error = "busy";
  else if (board.fund < job.wage) board.error = "fund";
  else {
    const ends = started + job.seconds * 1000;
    await db.query("UPDATE markets SET payroll=payroll-$2 WHERE road=$1", [
      road,
      job.wage,
    ]);
    const { id } = (
      await db.query(
        "INSERT INTO shifts(worker,road,role,started_at,ends_at,wage) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
        [
          crewStart === undefined ? p.unit : -p.unit,
          road,
          c.role,
          started,
          ends,
          job.wage,
        ],
      )
    ).rows[0];
    delete player.noCover;
    player.shift = {
      retail: true,
      id,
      role: c.role,
      road,
      started,
      ends,
      wage: job.wage,
    };
    delete player.board;
    delete player.quote;
  }
  return event;
}

export async function retailBookings(
  db: PoolClient,
  road: number,
  started: number,
) {
  const active = await db.query(
    "SELECT role,started_at,ends_at FROM shifts WHERE road=$1 AND (released_at IS NULL OR relief IS NOT NULL) AND ends_at>$2 AND started_at < $2::bigint + CASE WHEN role='pack' THEN $3::int ELSE $4::int END AND NOT EXISTS (SELECT 1 FROM batches WHERE shift=shifts.id)",
    [road, started, roles.pack.seconds * 1000, roles.till.seconds * 1000],
  );
  const bookings = active.rows.map((r) => ({
    role: r.role,
    start: Number(r.started_at),
    end: Number(r.ends_at),
  }));
  return bookings;
}
