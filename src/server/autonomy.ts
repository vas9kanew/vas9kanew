import {
  budget,
  fullness,
  nextWindow,
  record,
  type Note,
} from "../shared/day.js";
import { roles } from "../shared/work.js";
import { foods } from "../shared/food.js";
import type { Player } from "../shared/layout.js";
import { pricing, checkout } from "./retail.js";
import { marketRow } from "./stock.js";
import { startBatch } from "./production.js";
import { claim } from "./services.js";
import { dispatch } from "./delivery.js";
import type { PoolClient } from "pg";
import type { State } from "../shared/world.js";
import { housing } from "../shared/housing.js";
import { quarters } from "../shared/lodging.js";
import { stages, doneAt, type Member } from "../shared/team.js";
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
  if (m.rhythm) {
    const next = nextWindow(now, m.lastStart);
    if (next > now) return wait("window", next);
  }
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
  const hungry = fullness(m.diary, now) < 45;
  let food: keyof Stock | undefined = products
    .filter((id) => stock[id] > 0)
    .sort((a, b) => (hungry ? foods[b].calories - foods[a].calories : 0))[0];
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
        shelf![id] > 0 &&
        prices[id] <= 6 &&
        prices[id] <= budget(wallet(p), fee, 0).available,
    );
    if (!food) return fallback(wallet(p) < fee + 4 ? "fund" : "food");
    price = prices[food];
    stock[food]++;
  }
  const base = road - ((road - 1) % 3);
  for (const destination of [
    road,
    ...[base, base + 1, base + 2]
      .filter((x) => x !== road)
      .sort((a, b) => Math.abs(a - road) - Math.abs(b - road)),
  ]) {
    if (destination !== road) {
      // Only existing, funded employers. Do not wait for another worker holding the opposite market.
      const open = await db.query(
        "SELECT road FROM markets WHERE road=$1 AND payroll+till>=$2 FOR UPDATE SKIP LOCKED",
        [destination, roles.pack.wage],
      );
      if (!open.rowCount) continue;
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
        destination,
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
    if (destination === road) {
      const local = await claim(db, p, now, true);
      if (local) return local;
    }
  }
  return wait("work");
}

// Called inside the same transaction as the job. A retry cannot leave a second note or ration.
export function remember(before: Player, after: Player, now: number) {
  const old = before.member,
    m = after.member;
  if (!old || !m) return;
  const started =
    m.duty && !old.duty
      ? "shift"
      : after.haul?.clone && !before.haul
        ? "haul"
        : after.production?.clone && !before.production
          ? "production"
          : after.repair?.clone && !before.repair
            ? "repair"
            : undefined;
  const delta = wallet(after) - wallet(before);
  let note: Note | undefined;
  if (started) {
    m.lastStart = now;
    note = {
      at: now,
      kind: started,
      delta,
      road: m.duty?.shift.road,
      food: started === "shift" ? m.duty?.food : undefined,
    };
  } else if (m.earned > old.earned) {
    note = { at: now, kind: "wage", delta };
  } else if (m.auto !== old.auto) {
    const kind = m.auto?.reason;
    if (kind && kind !== "window" && kind !== "training" && kind !== "rest")
      note = { at: now, kind, delta: 0 };
  }
  if (note) {
    const lunch =
      m.duty && note.kind === "shift" ? stages(m.duty)[0] : undefined;
    if (lunch && lunch > now && note.food) {
      m.diary = {
        ...record(old.diary, note, 0),
        lunch: { at: lunch, calories: foods[note.food].calories },
      };
    } else m.diary = record(old.diary, note);
  }
  // Scheduled workers can eat from the home fridge after a non-shop job or while looking for work.
  if (
    m.rhythm &&
    m.auto &&
    !started &&
    !m.duty &&
    !after.repair?.clone &&
    !after.production?.clone &&
    !after.haul?.clone &&
    fullness(m.diary, now) < 35 &&
    (note?.kind === "wage" || note?.kind === "work")
  ) {
    const stock = pantry(after);
    const food = products
      .filter((id) => stock[id] > 0)
      .sort((a, b) => foods[b].calories - foods[a].calories)[0];
    if (food) {
      stock[food]--;
      after.pantry = stock;
      m.diary = record(m.diary, { at: now, kind: "meal", delta: 0, food });
    }
  }
}
