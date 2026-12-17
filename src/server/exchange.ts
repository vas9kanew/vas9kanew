import type { PoolClient } from "pg";
import {
  type Exchange,
  type ExchangeCommand,
  validCommute,
} from "../shared/exchange.js";
import { line, travel, quoteTrip } from "../shared/travel.js";
import { roadNumber, by, onStreet, market, today } from "../shared/street.js";
import { dailyLimit, menu } from "../shared/kitchen.js";
import { initialFund } from "../shared/work.js";
import type { State } from "../shared/world.js";
import { lifeAt } from "../shared/life.js";
import { work } from "./work.js";
import { kitchen } from "./kitchen.js";

// Read the whole local line in one snapshot. Only public details leave the server.
async function directory(
  db: PoolClient,
  roads: number[],
  unit: number,
  now: number,
): Promise<Exchange> {
  const result = await db.query(
    `
 SELECT r.road,coalesce(m.payroll+m.till,$3)::int AS fund,
 coalesce((SELECT json_agg(json_build_object('role',s.role,'start',s.started_at,'end',s.ends_at))
 FROM shifts s WHERE s.road=r.road AND (s.released_at IS NULL OR s.relief IS NOT NULL) AND s.ends_at>$2 AND NOT EXISTS(SELECT 1 FROM batches b WHERE b.shift=s.id)),'[]') AS bookings,
 coalesce((SELECT json_agg(j) FROM (
 SELECT k.ticket,k.offer AS meal FROM kitchens k WHERE k.road=r.road AND k.owner<>$4 AND k.offer IS NOT NULL
 AND m.payroll+m.till >= CASE k.offer WHEN 'fish' THEN $5::integer ELSE $6::integer END
 AND (SELECT count(*) FROM batches b WHERE b.road=k.road AND b.day=$7 AND b.meal=k.offer)<$8
 ORDER BY k.ticket LIMIT 6) j),'[]') AS offers
 FROM unnest($1::integer[]) r(road) LEFT JOIN markets m ON m.road=r.road ORDER BY r.road`,
    [
      roads,
      now,
      initialFund,
      unit,
      menu.fish.revenue,
      menu.vegetables.revenue,
      today(now),
      dailyLimit,
    ],
  );
  return { at: now, districts: result.rows };
}
export async function exchange(
  db: PoolClient,
  state: State,
  c: ExchangeCommand & { revision: number },
  now = Date.now(),
) {
  const p = state.player;
  if (
    !p?.unit ||
    p.shift ||
    state.revision !== c.revision ||
    p.until > now ||
    lifeAt(p.life, now).sleepUntil > now
  )
    return null;
  const unit = p.unit,
    roads = line(p),
    revision = c.revision;
  const refresh = async (error?: Exchange["error"]) => ({
    type: "playerChanged" as const,
    revision: revision + 1,
    player: {
      ...p,
      exchange: { ...(await directory(db, roads, unit, now)), error },
    },
  });
  if (c.type === "exchange") return refresh();
  if (!validCommute(c) || !onStreet(p) || !roads.includes(c.road)) return null;
  const from = roadNumber(p),
    local = c.road === from;
  if (local && (c.mode !== "walk" || !by(p, market))) return refresh("route");
  const route = local
    ? p
    : travel(p, { type: "travel", road: c.road, mode: c.mode }, now);
  if (!route) return refresh("route");
  const at = local ? now : route.until;
  // Stage travel in memory. Only save the fare and position when we also get a shift.
  const arrival = {
    ...state,
    player: { ...route, x: market, z: -4, until: 0 },
  };
  const result =
    typeof c.job === "number"
      ? await kitchen(
          db,
          arrival,
          { type: "kitchen", action: "join", value: c.job, revision },
          now,
          undefined,
          at,
        )
      : await work(
          db,
          arrival,
          { type: "startShift", role: c.job, revision },
          now,
          undefined,
          at,
        );
  if (!result?.player.shift)
    return refresh(
      typeof c.job === "number"
        ? "changed"
        : (result?.player.board?.error ?? "changed"),
    );
  const { player } = result;
  if (!local) player.until = at;
  player.shift = {
    ...result.player.shift,
    journey: { from, mode: c.mode, fare: quoteTrip(from, c.road, c.mode).fare },
  };
  delete player.exchange;
  delete player.counter;
  return result;
}
