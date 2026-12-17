import { reviewShift } from "../shared/relief.js";
import { homeRoad, quoteTrip } from "../shared/travel.js";
import type { PoolClient } from "pg";
import type { State } from "../shared/world.js";
import {
  commute,
  doneAt,
  lunch,
  tuitionTime,
  validTeam,
  type TeamCommand,
  type TeamError,
} from "../shared/team.js";
import { quarters, dayPass } from "../shared/lodging.js";
import { housing, term } from "../shared/housing.js";
import { pantry, wallet } from "../shared/market.js";
import { gate } from "../shared/street.js";
import { lifeAt } from "../shared/life.js";
import { meals } from "../shared/kitchen.js";
import { work } from "./work.js";
import { kitchen } from "./kitchen.js";

// One trial slot per household. Negative worker ids are reserved for its clone.
export async function team(
  db: PoolClient,
  state: State,
  c: TeamCommand & { revision: number },
  now = Date.now(),
  internal = false,
  destination?: number,
) {
  const p = state.player;
  if (
    !p?.unit ||
    (!internal && p.shift) ||
    state.revision !== c.revision ||
    (!internal && p.until > now) ||
    (!internal && lifeAt(p.life, now).sleepUntil > now) ||
    !validTeam(c, Object.keys(c).length)
  )
    return null;
  const player = { ...p },
    member = p.member,
    revision = c.revision;
  delete player.teamError;
  const event = {
    type: "playerChanged" as const,
    revision: revision + 1,
    player,
  };
  function fail(error: TeamError) {
    player.teamError = error;
    return event;
  }
  if (c.action === "invite") {
    if (member) return null;
    player.member = { name: c.name, look: c.look, experience: 0, earned: 0 };
    return event;
  }
  if (!member) return null;
  if (c.action === "lodge") {
    if (
      member.duty ||
      p.repair?.clone ||
      p.haul?.clone ||
      p.production?.clone ||
      (member.passUntil ?? 0) > now
    )
      return fail("rent");
    if (c.choice === "pass") {
      if (wallet(p) < dayPass || !housing(p).beds) return fail("rent");
      player.coins = wallet(p) - dayPass;
      player.member = { ...member, passUntil: now + term, preferDorm: false };
    } else {
      if (c.choice === "home" && housing(p).beds < 2) return fail("room");
      player.member = {
        ...member,
        preferDorm: c.choice === "dorm",
        passUntil: undefined,
      };
    }
    return event;
  }
  if (c.action === "rhythm") {
    if (!!member.rhythm === c.enabled) return null;
    const auto = member.auto;
    const idle = auto && (auto.reason === "window" || auto.reason === "sleep");
    player.member = {
      ...member,
      rhythm: c.enabled,
      auto: idle ? { next: now } : auto,
    };
    return event;
  }
  if (c.action === "automatic") {
    if (c.enabled === !!member.auto) return null;
    const trainedAt = member.trainedAt ?? now + tuitionTime;
    player.member = {
      ...member,
      trainedAt,
      auto: c.enabled
        ? {
            next: member.duty ? doneAt(member.duty) : Math.max(now, trainedAt),
            reason: trainedAt > now ? "training" : undefined,
          }
        : undefined,
    };
    return event;
  }
  if (p.repair?.clone || p.haul?.clone || p.production?.clone) return null;
  if (member.auto && !internal) return null;
  if (c.action === "train") {
    if (member.trainedAt) return null;
    player.member = { ...member, trainedAt: now + tuitionTime };
    return event;
  }
  if (c.action === "collect") {
    const d = member.duty;
    if (!d || now < doneAt(d)) return null;
    const paid = await db.query(
      "UPDATE shifts SET paid_at=$3 WHERE worker=$1 AND id=$2 AND paid_at IS NULL AND released_at IS NULL AND ends_at<=$3 RETURNING wage",
      [-p.unit, d.shift.id, now],
    );
    if (paid.rowCount !== 1 || paid.rows[0].wage !== d.shift.wage)
      throw Error("Team payroll mismatch");
    player.coins = wallet(p) + d.shift.wage;
    player.member = {
      ...member,
      duty: undefined,
      retailRecord: d.shift.retail
        ? reviewShift(member.retailRecord, d.shift.road, 1)
        : member.retailRecord,
      last: d,
      experience: member.experience + 1,
      earned: member.earned + d.shift.wage,
    };
    return event;
  }
  if (c.action !== "assign" || member.duty) return null;
  if (!member.trainedAt || member.trainedAt > now) return fail("skill");
  const beds = housing(p).beds;
  if (!beds) return fail("room");
  const { fee, room } = quarters(p, now + c.delay * 1000);
  if (!!fee !== c.rent || wallet(p) < fee) return fail("rent");
  const food = pantry(p);
  if (food[c.food] < 1) return fail("food");
  const walk =
    internal && destination !== undefined
      ? quoteTrip(homeRoad(p), destination, "walk").seconds * 1000
      : 0;
  const started = now + c.delay * 1000 + lunch + commute + walk;
  // Always dispatch from home even if the owner is visiting a different street.
  const home = {
    ...state,
    player: {
      ...p,
      visiting: walk ? destination : undefined,
      shift: undefined,
      until: 0,
    },
  };
  const result =
    c.job === "pack" || c.job === "till"
      ? await work(
          db,
          home,
          { type: "startShift", role: c.job, revision },
          now,
          started,
        )
      : await kitchen(
          db,
          home,
          {
            type: "kitchen",
            action: "cook",
            value: meals.indexOf(c.job),
            revision,
          },
          now,
          started,
        );
  const shift = result?.player.shift;
  if (!shift) return fail(result?.player.board?.error ?? "kitchen");
  food[c.food]--;
  delete player.noCover;
  player.pantry = food;
  player.coins = wallet(p) - fee;
  player.member = {
    ...member,
    duty: {
      shift,
      job: c.job,
      food: c.food,
      fee,
      room,
      gate: walk ? 0 : gate(p),
      walk: walk || undefined,
    },
  };
  if (!internal) {
    delete player.counter;
    delete player.board;
  }
  return event;
}
