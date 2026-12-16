import { replenish } from "./stock.js";
import type { PoolClient } from "pg";
import type { State } from "../shared/world.js";
import {
  type Kitchen,
  type Company,
  type Counter,
  type Meal,
  menu,
  meals,
  validKitchen,
  investment,
  dailyLimit,
  packing,
} from "../shared/kitchen.js";
import { by, market, onStreet, roadNumber, today } from "../shared/street.js";
import { wallet, supply } from "../shared/market.js";
import { lifeAt } from "../shared/life.js";

// storage.apply holds the player's row. Serialize local orders with shopping and payroll.
export async function kitchen(
  db: PoolClient,
  state: State,
  c: Kitchen & { revision: number },
  now = Date.now(),
  crewStart?: number,
  arrival?: number,
) {
  const p = state.player;
  if (
    !p?.unit ||
    state.revision !== c.revision ||
    !validKitchen(c) ||
    p.shift ||
    (crewStart === undefined
      ? !onStreet(p) || !by(p, market)
      : c.action !== "cook") ||
    p.until > now ||
    lifeAt(p.life, now).sleepUntil > now
  )
    return null;
  const road = roadNumber(p),
    day = today(now),
    unit = p.unit,
    player = { ...p, path: undefined, until: 0 };
  await db.query(
    "INSERT INTO markets(road,day,stock) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
    [road, day, supply],
  );
  const m = (
    await db.query(
      "SELECT day,stock,(payroll+till) AS fund FROM markets WHERE road=$1 FOR UPDATE",
      [road],
    )
  ).rows[0];
  if (m.day > day) return null;
  if (m.day < day)
    await db.query("UPDATE markets SET day=$2,stock=$3 WHERE road=$1", [
      road,
      day,
      replenish(m.stock),
    ]);
  const left = { fish: dailyLimit, vegetables: dailyLimit };
  for (const row of (
    await db.query<{ meal: Meal; n: number }>(
      "SELECT meal,count(*)::int n FROM batches WHERE road=$1 AND day=$2 GROUP BY meal",
      [road, day],
    )
  ).rows)
    left[row.meal] -= row.n;
  const { action, value } = c;
  const owner =
    action === "join"
      ? (
          await db.query(
            "SELECT owner FROM kitchens WHERE road=$1 AND ticket=$2 AND owner<>$3",
            [road, value, unit],
          )
        ).rows[0]?.owner
      : unit;
  const keys = [road, owner];
  const read = async (id: number) =>
    (
      await db.query<Company>(
        "SELECT cash,profit,completed,batch,offer FROM kitchens WHERE road=$1 AND owner=$2",
        [road, id],
      )
    ).rows[0];
  const company = await read(owner);
  let notice: Counter["notice"] = action === "view" ? undefined : "changed";
  if (action === "fund" && wallet(p) >= investment) {
    await db.query(
      "INSERT INTO kitchens(road,owner,cash) VALUES($1,$2,$3) ON CONFLICT(road,owner) DO UPDATE SET cash=kitchens.cash+$3",
      [...keys, investment],
    );
    player.coins = wallet(p) - investment;
    notice = "funded";
  } else if (action === "withdraw" && company?.cash && !company.offer) {
    await db.query(
      "UPDATE kitchens SET cash=0 WHERE road=$1 AND owner=$2",
      keys,
    );
    player.coins = wallet(p) + company.cash;
    notice = "withdrawn";
  } else if (action === "cancel" && company?.offer) {
    await db.query(
      "UPDATE kitchens SET offer=NULL,ticket=NULL WHERE road=$1 AND owner=$2",
      keys,
    );
    notice = undefined;
  } else if (
    action === "deliver" &&
    company?.batch &&
    company.batch.ends <= now
  ) {
    const b = company.batch;
    const done = await db.query(
      "UPDATE batches SET delivered=$3 WHERE road=$1 AND owner=$2 AND delivered IS NULL",
      [...keys, now],
    );
    if (done.rowCount !== 1) throw Error("Unexpected batch count");
    await db.query(
      "UPDATE markets SET stock=jsonb_set(stock,ARRAY[$2::text],to_jsonb((stock->>$2)::int+$3::int)) WHERE road=$1",
      [road, b.meal, b.quantity],
    );
    await db.query(
      "UPDATE kitchens SET cash=cash+$3,profit=profit+$4,completed=completed+1,batch=NULL WHERE road=$1 AND owner=$2",
      [...keys, b.revenue, b.revenue - b.cost],
    );
    notice = "delivered";
  } else if (
    company &&
    !company.batch &&
    (action === "join"
      ? company.offer
      : !company.offer && (action === "cook" || action === "hire"))
  ) {
    const meal = company.offer ?? meals[value],
      recipe = menu[meal],
      cost = recipe.materials + packing.wage;
    if (
      left[meal] > 0 &&
      Number(m.fund) >= recipe.revenue &&
      company.cash >= cost
    ) {
      notice = undefined;
      if (action === "hire") {
        await db.query(
          "UPDATE kitchens SET offer=$3,ticket=nextval('kitchen_offer') WHERE road=$1 AND owner=$2",
          [...keys, meal],
        );
      } else {
        const started = crewStart ?? arrival ?? now,
          ends = started + packing.seconds * 1000;
        const { id } = (
          await db.query(
            "INSERT INTO shifts(worker,road,role,started_at,ends_at,wage) VALUES($1,$2,'pack',$3,$4,$5) RETURNING id",
            [
              crewStart === undefined ? unit : -unit,
              road,
              started,
              ends,
              packing.wage,
            ],
          )
        ).rows[0];
        await db.query(
          "INSERT INTO batches(road,owner,shift,day,meal,materials,revenue) VALUES($1,$2,$3,$4,$5,$6,$7)",
          [...keys, id, day, meal, recipe.materials, recipe.revenue],
        );
        await db.query(
          "UPDATE kitchens SET cash=cash-$3,offer=NULL,ticket=NULL,batch=$4 WHERE road=$1 AND owner=$2",
          [
            ...keys,
            cost,
            {
              meal,
              ends,
              cost,
              quantity: recipe.quantity,
              revenue: recipe.revenue,
            },
          ],
        );
        await db.query("UPDATE markets SET payroll=payroll-$2 WHERE road=$1", [
          road,
          recipe.revenue,
        ]);
        player.shift = {
          id,
          role: "pack",
          road,
          started,
          ends,
          wage: packing.wage,
        };
        delete player.counter;
        delete player.board;
        delete player.quote;
        return {
          type: "playerChanged" as const,
          revision: state.revision + 1,
          player,
        };
      }
    }
  }
  const offers = (
    await db.query(
      "SELECT ticket AS id,offer AS meal FROM kitchens WHERE road=$1 AND offer IS NOT NULL AND owner<>$2 AND offer=ANY($3::text[]) ORDER BY ticket LIMIT 6",
      [
        road,
        unit,
        meals.filter((x) => left[x] > 0 && Number(m.fund) >= menu[x].revenue),
      ],
    )
  ).rows;
  player.counter = {
    road,
    day,
    company: await read(unit),
    left,
    fund: Number(m.fund),
    offers,
    notice,
  };
  return {
    type: "playerChanged" as const,
    revision: state.revision + 1,
    player,
  };
}
