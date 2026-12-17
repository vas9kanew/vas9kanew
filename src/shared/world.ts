import { modes, travel } from "./travel.js";
import { isRole } from "./work.js";
import { isStudio } from "../shared/houses.js";
import { transit, hallRoute, type Neighbor } from "./building.js";
import { progress } from "./intro.js";
import { train, habit } from "./growth.js";
import { bonus, parts, gear, gearCommand, equip } from "./gear.js";
import { isFood, meal } from "./food.js";
import { dayOf, reserve, lifeAt, sleepDuration } from "./life.js";
import { starterFinish, flat, fits, rect } from "./flat.js";
import { things } from "./actions.js";
import { validProject } from "./houses.js";
import { entry, route, problem, validFinish } from "./flat.js";
import { layout, walk, spawn, type Intent, type Player } from "./layout.js";
import { outdoor, streetAction, type Outdoor } from "./street.js";
import { validBasket, pantry } from "./market.js";
export const room = {
  id: layout.id,
  lamp: "lamp.bedside",
  initialLight: true,
} as const;
export type State = {
  revision: number;
  player?: Player;
  light: boolean;
  serverNow?: number;
};
export type SetLamp = {
  type: "setLamp";
  target: typeof room.lamp;
  on: boolean;
  revision: number;
};
export type LightChanged = {
  type: "lightChanged";
  target: typeof room.lamp;
  on: boolean;
  revision: number;
};
export type Command = SetLamp | (Intent & { revision: number });
function isOutdoor(c: Command): c is Outdoor & { revision: number } {
  return c.type === "visit" || outdoor.some((a) => a === c.type);
}
export const liveProtocol = "first-light-v2";
export const compactProtocol = "first-light-v3";
export type Reply =
  | { type: "position"; floor: number; id: number; x: number; z: number }
  | { type: "neighbor"; floor: number; person: Neighbor }
  | { type: "neighbors"; list: Neighbor[]; floor: number }
  | { type: "snapshot"; state: State }
  | { type: "invalid" };
import { validCommute } from "./exchange.js";
import { validFreight } from "./freight.js";
import { validRelease } from "./relief.js";
import { validTeam } from "./team.js";
import { validKitchen } from "./kitchen.js";
export function parseCommand(raw: string): Command | null {
  let c;
  try {
    c = JSON.parse(raw);
  } catch {
    return null;
  }
  if (c && Number.isSafeInteger(c.revision) && c.revision >= 0) {
    const fields = Object.keys(c).length;
    if (c.type === "release" && validRelease(c)) return c;
    if (c.type === "freight" && validFreight(c, fields)) return c;
    if (
      fields === 4 &&
      c.type === "recommend" &&
      Number.isSafeInteger(c.road) &&
      c.road > 0 &&
      Number.isInteger(c.room) &&
      c.room >= 1 &&
      c.room <= 8
    )
      return c;
    if (fields === 2 && c.type === "balance") return c;
    if (fields === 2 && c.type === "census") return c;
    if (fields === 2 && c.type === "services") return c;
    if (
      fields === 4 &&
      c.type === "repair" &&
      typeof c.clone === "boolean" &&
      Number.isInteger(c.id) &&
      c.id > 0 &&
      c.id <= 2147483647
    )
      return c;
    if (fields === 2 && c.type === "exchange") return c;
    if (fields === 5 && c.type === "commute" && validCommute(c)) return c;
    if (c.type === "team" && validTeam(c, fields)) return c;
    if (fields === 4 && c.type === "kitchen" && validKitchen(c)) return c;
    if (fields === 2 && c.type === "buyCar") return c;
    if (
      fields === 4 &&
      c.type === "travel" &&
      modes.includes(c.mode) &&
      Number.isSafeInteger(c.road) &&
      c.road > 0
    )
      return c;
    if (
      fields === 3 &&
      c.type === "train" &&
      ["food", "energy", "reset"].includes(c.talent)
    )
      return c;
    if (fields === 2 && c.type === "vacancies") return c;
    if (fields === 3 && c.type === "startShift" && isRole(c.role)) return c;
    if (
      fields === 3 &&
      c.type === "finishShift" &&
      Number.isSafeInteger(c.id) &&
      c.id > 0
    )
      return c;
    if (fields === 2 && c.type === "browse") return c;
    if (
      fields === 5 &&
      c.type === "buy" &&
      validBasket(c.items) &&
      Number.isSafeInteger(c.day) &&
      c.day >= 0 &&
      Number.isSafeInteger(c.road) &&
      c.road > 0
    )
      return c;
    if (
      fields === 3 &&
      c.type === "visit" &&
      Number.isSafeInteger(c.site) &&
      c.site >= 0
    )
      return c;
    if (fields === 2 && outdoor.includes(c.type)) return c;
    if (
      fields === 5 &&
      c.type === "estate" &&
      typeof c.action === "string" &&
      [
        "studio",
        "mail",
        "pay",
        "return",
        "list",
        "withdraw",
        "build",
        "open",
        "finish",
        "facade",
        "extend",
        "raise",
        "annex",
        "move",
        "stairs",
      ].includes(c.action) &&
      [c.site, c.value].every(
        (n) => Number.isSafeInteger(n) && n >= 0 && n <= 2147483647,
      )
    )
      return c;
    if (fields === 2 && (c.type === "exit" || c.type === "wave")) return c;
    if (
      fields === 3 &&
      (c.type === "lift" || c.type === "selectFloor") &&
      [1, 2, 3, 4, 5, 6].includes(c.floor)
    )
      return c;
    if (fields === 3 && c.type === "enter" && [0, 1, 2, 3].includes(c.door))
      return c;
    if (gearCommand(c)) return c;
    if (
      ["use", "eat", "sleep"].includes(c.type) &&
      typeof c.key === "string" &&
      /^[0-5]:([0-9]|1[01])$/.test(c.key) &&
      (c.type === "eat"
        ? Object.keys(c).length === 4 && isFood(c.food)
        : Object.keys(c).length === 3)
    )
      return c;
    if (
      c.type === "furnish" &&
      Object.keys(c).length === 4 &&
      Number.isInteger(c.room) &&
      c.room >= 0 &&
      c.room < 6 &&
      validFinish(c.finish)
    )
      return c;
    if (
      c.type === "walk" &&
      Object.keys(c).length === 4 &&
      Number.isFinite(c.x) &&
      Number.isFinite(c.z)
    )
      return c;
    if (
      c.type === "shirt" &&
      Object.keys(c).length === 3 &&
      [0, 1, 2].includes(c.shirt)
    )
      return c;
  }
  if (
    !c ||
    c.type !== "setLamp" ||
    c.target !== room.lamp ||
    typeof c.on !== "boolean" ||
    !Number.isSafeInteger(c.revision) ||
    c.revision < 0 ||
    Object.keys(c).length !== 4
  )
    return null;
  return c;
}
function consume(
  life: ReturnType<typeof lifeAt>,
  food: import("./food.js").Food,
) {
  const dish = meal(life.nutrition, food);
  return {
    ...life,
    growth: habit(life.growth, dayOf(life.at), food),
    nutrition: dish.nutrition,
    ...reserve(life, life.calories + dish.calories),
    health: Math.min(100, life.health + 8),
    ate: true,
  };
}
export function decide(
  state: State,
  c: Command,
  now = Date.now(),
):
  | LightChanged
  | { type: "playerChanged"; revision: number; player: Player }
  | null {
  if (
    c.type === "vacancies" ||
    c.type === "startShift" ||
    c.type === "release" ||
    c.type === "finishShift" ||
    state.player?.shift ||
    c.type === "freight" ||
    c.type === "balance" ||
    c.type === "census" ||
    c.type === "recommend" ||
    c.type === "services" ||
    c.type === "repair" ||
    c.type === "exchange" ||
    c.type === "commute" ||
    c.type === "team" ||
    c.type === "kitchen" ||
    c.type === "buy" ||
    c.type === "browse" ||
    c.type === "estate" ||
    c.revision !== state.revision
  )
    return null;
  if (c.type !== "setLamp") {
    const current: Player =
      state.player?.plan === undefined
        ? { ...spawn, ...entry(0, 0), shirt: state.player?.shirt ?? 0, plan: 0 }
        : state.player;
    const life = lifeAt(current.life, now);
    const p = { ...current, life };
    if (life.sleepUntil > now) return null;
    if (current.trip && current.trip.end > now) return null;
    if (c.type === "travel" || c.type === "buyCar") {
      const player = travel(p, c, now);
      return player
        ? { type: "playerChanged", revision: state.revision + 1, player }
        : null;
    }
    if (c.type === "train") {
      const growth = train(p, c.talent);
      return growth
        ? {
            type: "playerChanged",
            revision: state.revision + 1,
            player: { ...p, life: { ...life, growth } },
          }
        : null;
    }
    if (isOutdoor(c)) {
      const player = streetAction(p, c, now);
      return player
        ? { type: "playerChanged", revision: state.revision + 1, player }
        : null;
    }
    if (
      c.type === "exit" ||
      c.type === "enter" ||
      c.type === "lift" ||
      c.type === "selectFloor" ||
      c.type === "wave"
    ) {
      const moved = transit(p, c, now);
      return moved
        ? { type: "playerChanged", revision: state.revision + 1, player: moved }
        : null;
    }
    if (
      p.hall &&
      !["walk", "snack", "carry", "store", "arrange"].includes(c.type)
    )
      return null;
    let player: Player;
    if (c.type === "snack") {
      const g = gear(p),
        food = g.cooler[c.index];
      if (!food || now < p.until) return null;
      player = {
        ...p,
        gear: { ...g, cooler: g.cooler.filter((_, i) => i !== c.index) },
        life: consume(life, food),
      };
    } else if (c.type === "use" || c.type === "sleep" || c.type === "eat") {
      if (now < p.until) return null;
      const target = things(p).find((o) => o.key === c.key && o.near);
      if (!target) return null;
      if (c.type === "sleep") {
        if (target.kind !== "bed") return null;
        player = {
          ...p,
          life: {
            ...life,
            sleepUntil: now + sleepDuration,
            bed: { x: target.x, z: target.z, angle: target.angle },
          },
          path: undefined,
        };
      } else if (c.type === "eat") {
        if (target.kind !== "fridge") return null;
        if (!isFood(c.food)) return null;
        const stock = pantry(p);
        if (stock[c.food] <= 0) return null;
        stock[c.food]--;
        player = { ...p, pantry: stock, life: consume(life, c.food) };
      } else {
        const active =
          p.used?.[c.key] ?? (target.kind === "lamp" && state.light);
        player = { ...p, used: { ...p.used, [c.key]: !active } };
      }
    } else if (c.type === "plan") {
      if (!validProject(c.plan) || !flat(c.plan)[c.index]) return null;
      const decor = { ...p.decor },
        storage = { ...p.storage },
        used = { ...p.used };
      if (isStudio(c.plan) || isStudio(p.plan)) {
        if (isStudio(p.plan) && decor[0]) storage.studio = decor[0];
        if (!isStudio(p.plan)) {
          if (decor[0]) storage.lounge = decor[0];
          else delete storage.lounge;
        }
        const first = isStudio(c.plan)
          ? (storage.studio ?? starterFinish)
          : storage.lounge;
        if (first) decor[0] = first;
        else delete decor[0];
        for (const key of Object.keys(used))
          if (key.startsWith("0:")) delete used[key];
      }
      const slot = (c: import("./flat.js").Cell) =>
        [c.id, c.left, c.right].join("/");
      const previous = flat(
        isStudio(p.plan) ? (p.previousPlan ?? 0) : (p.plan ?? 0),
      );
      for (const cell of flat(c.plan)) {
        const old = previous.find((q) => q.id === cell.id) ?? {
            id: cell.id,
            x: 0,
            z: 0,
            left: 0,
            right: 0,
          },
          f = decor[cell.id];
        if (isStudio(c.plan)) continue;
        const saved = storage[slot(cell)];
        if (!saved && (!f || f.items.every((item) => fits(cell, rect(item)))))
          continue;
        if (f) storage[slot(old)] = f;
        if (saved) decor[cell.id] = saved;
        else delete decor[cell.id];
        delete storage[slot(cell)];
        for (const key of Object.keys(used))
          if (key.startsWith(cell.id + ":")) delete used[key];
      }
      player = {
        ...spawn,
        ...entry(c.plan, c.index),
        unit: p.unit,
        member: p.member,
        repair: p.repair,
        repairReceipt: p.repairReceipt,
        production: p.production,
        haul: p.haul,
        car: p.car,
        career: p.career,
        completed: p.completed,
        coins: p.coins,
        pantry: p.pantry,
        receipt: p.receipt,
        parcel: p.parcel,
        deliveries: p.deliveries,
        tasted: p.tasted,
        name: p.name,
        gear: p.gear,
        shirt: p.shirt,
        life,
        plan: c.plan,
        previousPlan: isStudio(c.plan)
          ? isStudio(p.plan)
            ? p.previousPlan
            : p.plan
          : undefined,
        decor,
        storage,
        used,
      };
    } else if (c.type === "furnish") {
      if (now < p.until || problem(p.plan!, c.room, c.finish, p, p.decor))
        return null;
      const used = { ...p.used };
      for (const k of Object.keys(used))
        if (
          k.startsWith(c.room + ":") &&
          things(p).find((o) => o.key === k)?.kind !==
            c.finish.items[Number(k.split(":")[1])]?.[0]
        )
          delete used[k];
      player = { ...p, used, decor: { ...p.decor, [c.room]: c.finish } };
    } else if (c.type === "shirt") {
      if (now < p.until) return null;
      const next = equip(p, {
        type: "dress",
        look: { ...gear(p).look, top: c.shirt },
      });
      if (!next) return null;
      player = { ...next, shirt: c.shirt };
    } else if (c.type !== "walk") {
      if (now < p.until) return null;
      const next = equip(p, c);
      if (!next) return null;
      player = next;
    } else {
      if (now < p.until) return null;
      if (c.type !== "walk") return null;
      const path = p.hall ? hallRoute(p, c) : route(p.plan!, p, c, p.decor);
      if (!path.length) return null;
      let length = 0,
        last: { x: number; z: number } = p;
      for (const pt of path) {
        length += Math.hypot(pt.x - last.x, pt.z - last.z);
        last = pt;
      }
      player = {
        ...p,
        ...last,
        path,
        until: now + length * 245,
        life: {
          ...life,
          nutrition: {
            ...life.nutrition,
            activity: Math.min(60, life.nutrition.activity + length * 0.33),
          },
        },
      };
    }
    const done = progress(p);
    if (
      c.type === "walk" ||
      c.type === "eat" ||
      c.type === "provision" ||
      c.type === "snack"
    )
      done.add(c.type);
    if (
      c.type === "dress" &&
      parts.some((k) => gear(p).look[k] !== gear(player).look[k])
    ) {
      done.add("dress");
      if (bonus(gear(player).look) > 0)
        player.life = {
          ...life,
          growth: habit(life.growth, dayOf(life.at), "style"),
        };
    }
    if (done.size) player.completed = [...done];
    return player
      ? { type: "playerChanged", revision: state.revision + 1, player }
      : null;
  }
  return null;
}
