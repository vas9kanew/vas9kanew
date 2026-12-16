import { dispatch } from "./delivery.js";
import type { PoolClient } from "pg";
import type { State } from "../shared/world.js";
import { housing } from "../shared/housing.js";
import { doneAt, hostel, type Member } from "../shared/team.js";
import {
  pantry,
  wallet,
  products,
  prices,
  supply,
  type Stock,
} from "../shared/market.js";
import { homeRoad } from "../shared/travel.js";
import { dayMinutes } from "../shared/life.js";
import { today } from "../shared/street.js";
import { team } from "./team.js";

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
    await db.query("UPDATE markets SET day=$2,stock=$3 WHERE road=$1", [
      road,
      day,
      supply,
    ]);
    return { ...supply };
  }
  return row.stock;
}
// The owner row is locked by the scheduler. Reserve a meal only with a paid job.
export async function automatic(db: PoolClient, state: State, now: number) {
  const p = state.player,
    m = p?.member;
  if (!p?.unit || !m?.auto || m.auto.next > now) return;
  const day = today(now),
    revision = state.revision;
  const wait = (
    reason: NonNullable<Member["auto"]>["reason"],
    next = now + 30000,
  ) => ({ ...p, member: { ...m, auto: { next, reason } } });
  if (p.haul?.clone) return wait(undefined, p.haul.end);
  if (m.duty) {
    if (doneAt(m.duty) > now) return wait(undefined, doneAt(m.duty));
    const paid = await team(
      db,
      state,
      { type: "team", action: "collect", revision },
      now,
      true,
    );
    if (!paid) throw Error("Missing team shift");
    paid.player.member!.auto = { next: now + 10000, reason: "rest" };
    return paid.player;
  }
  if (!m.trainedAt || m.trainedAt > now) return wait("training", m.trainedAt);
  const count = m.daily?.day === day ? m.daily.count : 0;
  if (count >= 3) return wait("sleep", (day + 1) * dayMinutes * 1000);
  const beds = housing(p).beds;
  if (!beds) return wait("room");
  const run = await dispatch(db, p, now, true);
  if (run) return run;
  const rent = beds < 2,
    fee = rent ? hostel : 0,
    stock = pantry(p),
    road = homeRoad(p);
  if (wallet(p) < fee) return wait("fund");
  let food = products.find((id) => stock[id] > 0);
  let price = 0;
  let shelf: Stock | undefined;
  if (!food) {
    shelf = await shelves(db, road, now);
    food = (["oats", "berries", "nuts"] as const).find(
      (id) => shelf![id] > 0 && prices[id] + fee <= wallet(p),
    );
    if (!food) return wait(wallet(p) < fee + 4 ? "fund" : "food");
    price = prices[food];
    stock[food]++;
  }
  for (const job of (m.experience >= 2 ? ["till", "pack"] : ["pack"]) as (
    "pack" | "till"
  )[]) {
    const result = await team(
      db,
      { ...state, player: { ...p, pantry: stock } },
      { type: "team", action: "assign", food, rent, delay: 0, job, revision },
      now,
      true,
    );
    const out = result?.player,
      worker = out?.member;
    if (!out || !worker?.duty) continue;
    if (shelf) {
      shelf[food]--;
      await db.query("UPDATE markets SET stock=$2,till=till+$3 WHERE road=$1", [
        road,
        shelf,
        price,
      ]);
      out.coins = wallet(out) - price;
      await db.query(
        "INSERT INTO sales(buyer,revision,road,items,total,balance,paid_at) VALUES($1,$2,$3,$4,$5,$6,$7)",
        [
          -p.unit,
          revision + 1,
          road,
          JSON.stringify([food]),
          price,
          out.coins,
          now,
        ],
      );
    }
    worker.daily = { day, count: count + 1 };
    worker.spent = (m.spent ?? 0) + fee + price;
    worker.auto = { next: doneAt(worker.duty) };
    return out;
  }
  return wait("work");
}
