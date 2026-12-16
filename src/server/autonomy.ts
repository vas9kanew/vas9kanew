import { pricing, checkout } from "./retail.js";
import { marketRow } from "./stock.js";
import { startBatch } from "./production.js";
import { claim } from "./services.js";
import { dispatch } from "./delivery.js";
import type { PoolClient } from "pg";
import type { State } from "../shared/world.js";
import { housing } from "../shared/housing.js";
import { quarters } from "../shared/lodging.js";
import { doneAt, type Member } from "../shared/team.js";
import { pantry, wallet, products, type Stock } from "../shared/market.js";
import { homeRoad } from "../shared/travel.js";
import { dayMinutes } from "../shared/life.js";
import { today } from "../shared/street.js";
import { team } from "./team.js";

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
  if (p.repair?.clone) return wait(undefined, p.repair.end);
  if (p.production?.clone) return wait(undefined, p.production.end);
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
  const batch = await startBatch(db, p, now, true);
  if (batch) return batch;
  const { fee } = quarters(p, now),
    rent = !!fee,
    stock = pantry(p),
    road = homeRoad(p);
  const fallback = async (reason: "work" | "fund" | "food") =>
    (await claim(db, p, now, true)) ?? wait(reason);
  if (wallet(p) < fee) return fallback("fund");
  let food = products.find((id) => stock[id] > 0);
  let price = 0;
  let shelf: Stock | undefined;
  let offer: Awaited<ReturnType<typeof pricing>> | undefined;
  if (!food) {
    const row = await marketRow(db, road, now);
    shelf = row.stock;
    offer = pricing(row);
    const prices = offer.rates;
    food = (["oats", "berries", "nuts"] as const).find(
      (id) =>
        shelf![id] > 0 && prices[id] <= 6 && prices[id] + fee <= wallet(p),
    );
    if (!food) return fallback(wallet(p) < fee + 4 ? "fund" : "food");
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
    if (shelf && offer) {
      await checkout(db, road, shelf, offer, "clones", [food]);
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
  return fallback("work");
}
