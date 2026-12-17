import type { PoolClient } from "pg";
import { record } from "../shared/day.js";
import { settleBlock } from "./citizens.js";
import { pantry, wallet } from "../shared/market.js";
import { stages } from "../shared/team.js";
import { residents } from "../shared/residents.js";
import { roles, type Shift } from "../shared/work.js";
import {
  quoteExit,
  reviewShift,
  validRelease,
  type Release,
  type Relief,
} from "../shared/relief.js";
import type { State } from "../shared/world.js";

// Only residents between local errands, already in this district, can accept immediately.
async function findCover(db: PoolClient, s: Shift, now: number, wage: number) {
  await settleBlock(db, s.road, now);
  const end = residents(s.road, s.ends);
  const present = residents(s.road, now)
    .filter(
      (n) =>
        n.road === s.road &&
        end[n.room - 1].activity !== "sleep" &&
        (n.activity === "rest" ||
          n.activity === "stroll" ||
          n.activity === "walk"),
    )
    .map((n) => n.room);
  if (!present.length) return;
  const row = (
    await db.query(
      `SELECT resident,room,member,action,due FROM city_clones
 WHERE home=$1 AND room=ANY($2::integer[]) AND action IN ('start','purchase','supper') AND due>$3
 AND (rent_due IS NULL OR rent_due>$3) AND (member->>'experience')::int >= $4
 AND NOT(member ? 'reserved') AND NOT(member ? 'relief')
 ORDER BY (member->>'cash')::int,room LIMIT 1 FOR UPDATE SKIP LOCKED`,
      [s.road, present, s.ends, roles[s.role].required],
    )
  ).rows[0];
  if (!row) return;
  const relief: Relief = {
    id: s.id,
    end: s.ends,
    wage,
    resume: Number(row.due),
    action: row.action,
  };
  const diary = record(row.member.diary, {
    at: now,
    kind: "cover",
    delta: 0,
    road: s.road,
  });
  await db.query(
    "UPDATE city_clones SET action='cover',due=$2,member=$3 WHERE resident=$1",
    [row.resident, s.ends, { ...row.member, diary, relief }],
  );
  return { resident: row.resident, room: row.room as number };
}

export async function release(
  db: PoolClient,
  state: State,
  c: Release & { revision: number },
  now: number,
) {
  const p = state.player,
    m = p?.member;
  const s = c.clone ? m?.duty?.shift : p?.shift;
  if (
    !p?.unit ||
    !s?.retail ||
    !validRelease(c) ||
    c.revision !== state.revision ||
    s.id !== c.id ||
    now >= s.ends ||
    (c.mode === "cancel") !== now < s.started
  )
    return null;
  const player = { ...p };
  const event = {
    type: "playerChanged" as const,
    revision: state.revision + 1,
    player,
  };
  const q = quoteExit(s, now);
  const cover =
    c.mode === "handoff" ? await findCover(db, s, now, q.remaining) : undefined;
  if (c.mode === "handoff" && !cover) {
    player.noCover = s.id;
    return event;
  }
  const penalty = c.mode === "leave" ? q.penalty : 0;
  const pay = q.earned - penalty;
  const change = c.mode === "leave" ? q.change : 0;
  const result = await db.query(
    `UPDATE shifts SET released_at=$3,payout=$4,relief=$5
 WHERE id=$1 AND worker=$2 AND paid_at IS NULL AND released_at IS NULL AND ends_at>$3
 AND NOT EXISTS (SELECT 1 FROM batches WHERE shift=shifts.id) RETURNING wage,road`,
    [s.id, c.clone ? -p.unit : p.unit, now, pay, cover?.resident ?? null],
  );
  if (
    result.rowCount !== 1 ||
    result.rows[0].wage !== s.wage ||
    result.rows[0].road !== s.road
  )
    throw Error("Shift reservation mismatch");
  if (!cover)
    await db.query("UPDATE markets SET payroll=payroll+$2 WHERE road=$1", [
      s.road,
      s.wage - pay,
    ]);
  player.coins = wallet(p) + pay;
  delete player.noCover;
  const old = c.clone ? m?.retailRecord : p.retailRecord;
  const book = {
    ...(c.mode === "cancel" ? old : reviewShift(old, s.road, change)),
    exit: {
      id: s.id,
      at: now,
      road: s.road,
      mode: c.mode,
      pay,
      penalty,
      change,
      room: cover?.room,
      balance: cover ? q.remaining : 0,
    },
  };
  if (c.clone && m) {
    if (c.mode === "cancel" && m.duty && now < stages(m.duty)[0]) {
      const stock = pantry(p);
      stock[m.duty.food]++;
      player.pantry = stock;
      player.coins += m.duty.fee;
    }
    player.member = {
      ...m,
      retailRecord: book,
      earned: m.earned + pay,
      duty: undefined,
      auto: undefined,
      diary: record(m.diary, {
        at: now,
        kind: c.mode,
        delta: player.coins - wallet(p),
        road: s.road,
      }),
    };
  } else {
    player.retailRecord = { ...book, partial: (book.partial ?? 0) + pay };
    delete player.shift;
    if (p.career)
      player.career = { ...p.career, earned: p.career.earned + pay };
  }
  return event;
}
