import { test, expect } from "vitest";
import { once } from "node:events";
import { WebSocket } from "ws";
import { launch } from "../src/server/core.js";
import { parseCommand, room, decide, type Reply } from "../src/shared/world.js";
import { language, ru, en } from "../src/client/locale.js";
const cmd = {
  type: "setLamp",
  target: room.lamp,
  on: false,
  revision: 0,
} as const;
test("strict, versioned lamp commands", () => {
  for (const value of [
    "bad",
    "null",
    ...[
      { ...cmd, owner: "not-mine" },
      { ...cmd, on: 0 },
      { ...cmd, target: "door" },
      { ...cmd, revision: -1 },
      { ...cmd, type: "purchase" },
    ].map((x) => JSON.stringify(x)),
  ])
    expect(parseCommand(value)).toBeNull();
  expect(parseCommand(JSON.stringify(cmd))).toEqual(cmd);
  expect(decide({ revision: 1, light: true }, cmd)).toBeNull();
  expect(decide({ revision: 0, light: false }, cmd)).toBeNull();
});
test("saved locale, detection, fallback and complete translations", () => {
  expect(language("en", "ru")).toBe("en");
  expect(language(null, "ru-RU")).toBe("ru");
  expect(language("invalid", "de")).toBe("en");
  expect(Object.keys(en).sort()).toEqual(Object.keys(ru).sort());
  for (const s of [...Object.values(en), ...Object.values(ru)])
    expect(s.trim()).not.toBe("");
});
const database = process.env.TEST_DATABASE_URL;
test.skipIf(!database)(
  "real PostgreSQL, two owners, concurrent tabs, replay, restart",
  async () => {
    const origin = "http://localhost:3000";
    const events: unknown[] = [];
    const start = () =>
      launch(database!, origin, 0, (_, event) => events.push(event));
    let game = await start();
    const base = () =>
      "http://127.0.0.1:" +
      (game.server.address() as import("net").AddressInfo).port;
    async function guest() {
      const res = await fetch(base() + "/session", {
        method: "POST",
        headers: { origin },
      });
      expect(res.status).toBe(204);
      return res.headers.get("set-cookie")!.split(";")[0];
    }
    const next = async (ws: WebSocket): Promise<Reply> =>
      JSON.parse((await once(ws, "message"))[0].toString());
    async function join(cookie: string, light = true, revision = 0) {
      const ws = new WebSocket(base().replace("http", "ws") + "/play", {
        headers: { origin, cookie },
      });
      expect(await next(ws)).toMatchObject({
        type: "snapshot",
        state: {
          player: { life: { hunger: 45 } },
          light,
          revision,
          serverNow: expect.any(Number),
        },
      });
      return ws;
    }
    try {
      expect(
        (await fetch(base() + "/session", { method: "POST" })).status,
      ).toBe(403);
      const a = await guest(),
        b = await guest();
      const first = await join(a),
        second = await join(a),
        other = await join(b);
      other.send(JSON.stringify({ ...cmd, owner: a }));
      expect(await next(other)).toEqual({ type: "invalid" });
      const moveIn = {
        type: "furnish",
        room: 0,
        finish: { paint: 2, items: [] },
        revision: 0,
      };
      const both = Promise.all([next(first), next(second)]);
      for (const ws of [first, second]) ws.send(JSON.stringify(moveIn));
      for (const msg of await both)
        expect(msg).toMatchObject({
          type: "snapshot",
          state: { player: { plan: studio }, light: true, revision: 1 },
        });
      await game.stop();
      expect(events).toHaveLength(1);
      game = await start();
      const resumed = new WebSocket(base().replace("http", "ws") + "/play", {
        headers: { origin, cookie: a },
      });
      expect(await next(resumed)).toMatchObject({
        state: { revision: 1, player: { plan: studio } },
      });
      await join(b);
      resumed.send(JSON.stringify({ ...cmd, on: true }));
      expect(await next(resumed)).toMatchObject({
        type: "snapshot",
        state: { player: { plan: studio }, light: true, revision: 1 },
      });
      const finish = { paint: 4, floor: 5, items: [] };
      resumed.send(
        JSON.stringify({ type: "furnish", room: 0, finish, revision: 1 }),
      );
      expect(await next(resumed)).toMatchObject({
        state: { revision: 2, player: { decor: { 0: finish } } },
      });
      await game.stop();
      game = await start();
      const restored = new WebSocket(base().replace("http", "ws") + "/play", {
        headers: { origin, cookie: a },
      });
      expect(await next(restored)).toMatchObject({
        state: { revision: 2, player: { decor: { 0: finish } } },
      });
      await join(b);
    } finally {
      await game.stop();
    }
  },
  20000,
);
import { walk, spawn } from "../src/shared/layout.js";
test("segment collision, bounds, cooldown and valid floor", () => {
  expect(walk(spawn, 3, 2, 0)).toBeNull();
  expect(walk(spawn, -6, 1, 0)).toBeNull();
  expect(walk({ ...spawn, until: 10 }, 0, 2, 1)).toBeNull();
  expect(walk(spawn, 0, 2, 1)?.z).toBe(2);
  expect(parseCommand('{"type":"shirt","shirt":4,"revision":0}')).toBeNull();
});
import { template } from "../src/shared/layout.js";
test("same geometry rules for a shifted stool", () => {
  const plan = template("variant", { seat: [0, 2] });
  expect(walk(spawn, -2.2, 0.72, 0)).toBeNull();
  expect(walk(spawn, -2.2, 0.72, 0, plan)?.x).toBe(-2.2);
});
import {
  shapes,
  encode,
  order,
  flat,
  route,
  entry,
  count,
} from "../src/shared/flat.js";
test("all presets have six distinct connected cells and reversible assignment", () => {
  for (let i = 0; i < 720; i++) expect(encode(order(i))).toBe(i);
  for (let s = 0; s < shapes.length; s++) {
    const plan = s * 720;
    expect(flat(plan)).toHaveLength(6);
    for (let i = 1; i < 6; i++)
      expect(
        route(plan, entry(plan, 0), entry(plan, i)).length,
      ).toBeGreaterThan(0);
  }
  expect(
    parseCommand(
      JSON.stringify({ type: "plan", plan: count, index: 1, revision: 0 }),
    ),
  ).toBeNull();
});
test("all variants route through doors", () => {
  for (let plan = 0; plan < count; plan++) {
    const origin = entry(plan, 0);
    for (const dest of [...flat(plan).slice(1), doorstep(plan)])
      if (!route(plan, origin, dest).length) throw Error("unreachable " + plan);
  }
}, 60000);
test("move in, route to another room and reject premature moves", () => {
  const start = decide(
    { light: true, revision: 0 },
    { type: "plan", plan: 0, index: 0, revision: 0 },
    10,
  );
  if (start?.type !== "playerChanged") throw Error();
  const cmd = { type: "walk" as const, revision: 1, x: 12, z: 6 };
  const end = decide(
    { light: true, revision: 1, player: start.player },
    cmd,
    20,
  );
  if (end?.type !== "playerChanged") throw Error();
  expect(end.player.z).toBe(6);
  expect(
    decide(
      { light: true, revision: 2, player: end.player },
      { ...cmd, x: 0, revision: 2 },
      21,
    ),
  ).toBeNull();
});
import { original, problem, validFinish } from "../src/shared/flat.js";
test("validate room contents and reachability", () => {
  const hero = { x: 0, z: 0 };
  for (let room = 0; room < 6; room++)
    expect(problem(0, room, original(room), hero)).toBeUndefined();
  expect(problem(0, 0, { paint: 1, items: [["sofa", 2.75, 1, 0]] }, hero)).toBe(
    "edge",
  );
  expect(
    problem(
      0,
      0,
      {
        paint: 1,
        items: [
          ["seat", 1, 1, 0],
          ["seat", 1, 1, 1],
        ],
      },
      hero,
    ),
  ).toBe("overlap");
  expect(problem(0, 0, { paint: 1, items: [["seat", 0, 2.5, 2]] }, hero)).toBe(
    "door",
  );
  expect(
    problem(0, 0, { paint: 1, items: [["seat", 1, 1, 0]] }, { x: 1, z: 1 }),
  ).toBe("hero");
  expect(validFinish({ paint: 1, items: [["forged", 1, 1, 0]] })).toBe(false);
  expect(
    parseCommand(
      '{"type":"furnish","revision":1,"room":0,"finish":{"paint":10,"items":[]}}',
    ),
  ).toBeNull();
});
test("rotated dimensions affect navigation only for the edited apartment", () => {
  const hero = { x: 0, z: 0 },
    end = { x: 2, z: 2 };
  const custom = {
    0: {
      paint: 4,
      items: [["bench", 1, 2, 0] as import("../src/shared/flat.js").Piece],
    },
  };
  expect(route(0, hero, end, custom)).toEqual([]);
  custom[0].items[0][3] = 1;
  expect(route(0, hero, end, custom).length).toBeGreaterThan(0);
});
test("old finishes remain valid and floor choices are checked", () => {
  const f = original(0);
  expect(validFinish(f)).toBe(true);
  for (let floor = 0; floor < 8; floor++)
    expect(validFinish({ ...f, floor })).toBe(true);
  for (const floor of [-1, 8, 2.5])
    expect(validFinish({ ...f, floor })).toBe(false);
});
import { things, actions, approach } from "../src/shared/actions.js";
test("independent lamp switches, distance, movement and room checks", () => {
  const p = {
    ...spawn,
    x: 0,
    z: 0,
    plan: 0,
    decor: {
      0: {
        paint: 0,
        items: [
          ["lamp", 1, 0, 0],
          ["lamp", -1, 0, 0],
        ] as import("../src/shared/flat.js").Piece[],
      },
    },
  };
  const c = { type: "use" as const, key: "0:0", revision: 1 };
  const event = decide({ revision: 1, player: p, light: true }, c, 100);
  expect(event).toMatchObject({ player: { used: { "0:0": false } } });
  for (const player of [
    { ...p, until: 110 },
    { ...p, x: -2 },
    { ...p, x: 6 },
  ])
    expect(decide({ revision: 1, player, light: true }, c, 100)).toBeNull();
  expect(decide({ revision: 0, player: p, light: true }, cmd)).toBeNull();
  for (const o of things({ ...spawn, plan: 0, x: 0, z: 0 })) {
    expect(actions[o.kind]).toBeDefined();
    if (!o.near)
      expect(
        approach({ ...spawn, plan: 0, x: 0, z: 0 }, o.key),
        o.kind,
      ).toBeDefined();
  }
});

import { rect, fits, contains, profiles } from "../src/shared/flat.js";
test("facade, walking, rotation and moving between profiles", () => {
  const plan = (shapes.length - profiles.length + 1) * 720;
  const c = flat(plan)[0];
  expect(contains(c, 2, -5)).toBe(true);
  expect(contains(c, -2, -5)).toBe(false);
  expect(route(plan, entry(plan, 0), { x: 1, z: -4 })).not.toHaveLength(0);
  expect(route(plan, entry(plan, 0), { x: -2, z: -5 })).toHaveLength(0);
  for (let i = 0; i < 16; i++)
    expect(validFinish({ paint: 0, items: [["desk", 1, -4, i / 4]] })).toBe(
      true,
    );
  expect(validFinish({ paint: 0, items: [["desk", 1, -4, 0.15]] })).toBe(false);
  expect(fits(c, rect(["desk", -1, -4, 0.5]))).toBe(false);
  const finish = {
    paint: 0,
    items: [["lamp", 1, -4, 0.25] as import("../src/shared/flat.js").Piece],
  };
  expect(problem(plan, 0, finish, entry(plan, 0))).toBeUndefined();
  const player = {
    ...entry(plan, 0),
    until: 0,
    shirt: 0,
    plan,
    decor: { 0: finish },
  };
  const move = decide(
    { revision: 0, light: true, player },
    { type: "plan", index: 0, plan: 0, revision: 0 },
    5,
  );
  if (move?.type !== "playerChanged") throw Error();
  expect(move.player.decor?.[0]).toBeUndefined();
  const back = decide(
    { revision: 1, light: true, player: move.player },
    { type: "plan", index: 0, plan, revision: 1 },
    9,
  );
  if (back?.type !== "playerChanged") throw Error();
  expect(back.player.decor?.[0]).toEqual(finish);
});

import { apartment } from "../src/client/flat.js";
test("door swings around a fixed side hinge and clears the opening", () => {
  const model = apartment(0);
  try {
    const hinge = model.root.getObjectByName("door-hinge")!;
    const pos = hinge.position.clone();
    const frame = hinge.parent!.position;
    model.slide(0, 0);
    expect(hinge.rotation.y).toBe(0);
    model.slide(frame.x, frame.z);
    expect(hinge.rotation.y).toBeCloseTo(Math.PI);
    expect(hinge.position.equals(pos)).toBe(true);
    model.slide(0, 0);
    expect(hinge.rotation.y).toBe(0);
  } finally {
    model.dispose();
  }
});

import { lifeAt, sleepDuration } from "../src/shared/life.js";
test("meals and sleep are checked by proximity and survive a snapshot", () => {
  const now = 10_000;
  const player = {
    ...spawn,
    plan: 0,
    until: 0,
    x: 0,
    z: 0,
    life: lifeAt(undefined, now),
  };
  const fridge = things(player).find((o) => o.kind === "fridge")!;
  const bed = things(player).find((o) => o.kind === "bed")!;
  const state = { revision: 0, light: true, player };
  const eat = {
    type: "eat",
    key: fridge.key,
    food: "omelette",
    revision: 0,
  } as const;
  expect(parseCommand(JSON.stringify(eat))).toEqual(eat);
  expect(decide(state, eat, now)).toBeNull();
  const kitchen = approach(player, fridge.key)!;
  const meal = decide(
    { ...state, player: { ...player, ...kitchen } },
    eat,
    now,
  );
  if (meal?.type !== "playerChanged") throw Error("Meal rejected");
  expect(meal.player.life?.hunger).toBe(39);
  const bedroom = approach(player, bed.key)!;
  const afterMeal = {
    ...state,
    revision: 1,
    player: { ...meal.player, ...bedroom },
  };
  expect(decide(afterMeal, eat, now)).toBeNull();
  const sleep = decide(
    afterMeal,
    { type: "sleep", key: bed.key, revision: 1 },
    now,
  );
  if (sleep?.type !== "playerChanged") throw Error("Sleep rejected");
  const persisted = JSON.parse(JSON.stringify(sleep.player));
  expect(lifeAt(persisted.life, now + sleepDuration).energy).toBe(100);
  expect(lifeAt(persisted.life, now + sleepDuration).slept).toBe(true);
  expect(
    decide(
      { ...state, revision: 2, player: persisted },
      { type: "plan", index: 0, plan: 0, revision: 2 },
      now + 1,
    ),
  ).toBeNull();
});

import {
  initialNutrition,
  meal,
  mood,
  vitaminNeeds,
} from "../src/shared/food.js";
test("vitamin gaps reduce mood and the satiety gained from a meal", () => {
  const nutrition = initialNutrition();
  nutrition.nutrients.D = 0;
  const first = meal(nutrition, "seaweed");
  expect(first.calories).toBeLessThan(250);
  expect(mood(first.nutrition, 20, 80).deficit).toEqual(["D"]);
  const balanced = meal(first.nutrition, "omelette");
  expect(mood(balanced.nutrition, 20, 80).value).toBeGreaterThan(
    mood(first.nutrition, 20, 80).value,
  );
  expect(vitaminNeeds(50).B).toBeGreaterThan(vitaminNeeds(0).B);
  expect(
    parseCommand(
      JSON.stringify({
        type: "eat",
        food: "__proto__",
        key: "3:1",
        revision: 0,
      }),
    ),
  ).toBeNull();
});

test("mood has a comfort range and still accounts for diet", () => {
  const n = initialNutrition();
  expect(mood(n, 11, 80).value).toBe(100);
  expect(mood(n, 15, 80).value).toBe(100);
  expect(mood(n, 30, 80).value).toBeLessThan(100);
  expect(mood(n, 11, 60).value).toBeLessThan(100);
  n.nutrients.A = 0;
  expect(mood(n, 11, 80).value).toBe(88);
});

test("old saves, one game day and upgraded calorie capacity", () => {
  const full = { ...lifeAt(undefined, 0), hunger: 0, calories: undefined };
  expect(lifeAt(full, 0).calories).toBe(10000);
  const next = lifeAt(full, 1440000);
  expect(next.calories).toBeCloseTo(6000);
  expect(next.hunger).toBeCloseTo(40);
  const upgraded = lifeAt({ ...next, capacityBonus: 2000 }, next.at);
  expect(upgraded.hunger).toBe(50);
  expect(lifeAt(upgraded, 2880000).calories).toBeCloseTo(2000);
});
test("full heroes can keep eating for vitamins without exceeding the cap", () => {
  const initial = { ...spawn, plan: 0, x: 0, z: 0, until: 0 };
  const fridge = things(initial).find((o) => o.kind === "fridge")!;
  const life = lifeAt(undefined, 0);
  life.nutrition.nutrients.C = 0;
  let player: import("../src/shared/layout.js").Player = {
    ...initial,
    ...approach(initial, fridge.key),
    life: { ...life, calories: 10000, hunger: 0 },
  };
  for (let revision = 0; revision < 4; revision++) {
    const result = decide(
      { light: true, revision, player },
      { type: "eat", key: fridge.key, food: "berries", revision },
      0,
    );
    if (result?.type !== "playerChanged") throw Error("Rejected meal");
    player = result.player;
    expect(player.life?.calories).toBe(10000);
    expect(player.life?.nutrition?.nutrients.C).toBe(
      Math.min(100, 42 * (revision + 1)),
    );
  }
});

import {
  gear,
  pack,
  suggestSpot,
  currentRoom,
  bonus,
  cells,
  weight,
  equip,
  coolerLimit,
} from "../src/shared/gear.js";
test("backpack respects weight, footprint, hands and furniture transfer", () => {
  const p = { ...spawn, plan: 0, x: 0, z: 0 };
  const sofa = things(p).find((o) => o.kind === "sofa")!;
  const nearby = { ...p, ...approach(p, sofa.key)! };
  const action = { type: "take", key: sofa.key } as const;
  expect(equip(p, action)).toBeUndefined();
  const carrying = equip(nearby, action)!;
  expect(things(carrying).some((o) => o.kind === "sofa")).toBe(false);
  expect(weight(gear(carrying))).toBe(62);
  expect(cells(gear(carrying).bag[0])).toEqual([0, 1, 2, 4, 5, 6]);
  expect(pack(gear(carrying), "sofa")).toBeUndefined();
  expect(
    equip(carrying, { type: "arrange", index: 0, at: 3, turned: false }),
  ).toBeUndefined();
  const withBook = equip(carrying, { type: "store", hand: "left" })!;
  expect(
    equip(withBook, { type: "arrange", index: 1, at: 1, turned: false }),
  ).toBeUndefined();
  expect(
    gear(equip(withBook, { type: "carry", index: 1, hand: "left" })!).left,
  ).toBe("book");
  const moved = equip(carrying, {
    type: "arrange",
    index: 0,
    at: 5,
    turned: false,
  })!;
  expect(cells(gear(moved).bag[0])).toEqual([5, 6, 7, 9, 10, 11]);
  const [, x, z, turn] = suggestSpot(moved, "sofa");
  const cmd = {
    type: "place",
    index: 0,
    room: currentRoom(moved)!.id,
    x,
    z,
    turn,
  } as const;
  expect(parseCommand(JSON.stringify({ ...cmd, revision: 0 }))).toBeTruthy();
  expect(
    parseCommand(JSON.stringify({ ...cmd, revision: 0, turn: 0.1 })),
  ).toBeNull();
  expect(equip(moved, { ...cmd, room: (cmd.room + 1) % 6 })).toBeUndefined();
  expect(equip(moved, { ...cmd, x: 9 })).toBeUndefined();
  expect(gear(moved).bag).toHaveLength(1);
  const placed = equip(moved, cmd)!;
  expect(placed.decor?.[cmd.room]?.items.at(-1)).toEqual(["sofa", x, z, turn]);
  expect(things(placed).filter((o) => o.kind === "sofa")).toHaveLength(1);
  expect(gear(placed).bag).toHaveLength(0);
});
test("mirror and cooler require proximity, snack is portable and single use", () => {
  const now = 100,
    p = { ...spawn, plan: 0, x: 0, z: 0 };
  const mirror = things(p).find((o) => o.kind === "chest")!;
  const fridge = things(p).find((o) => o.kind === "fridge")!;
  const command = {
    type: "dress",
    look: { ...gear(p).look, hat: 2, top: 3, bottom: 2 },
  } as const;
  expect(equip(p, command)).toBeUndefined();
  const dressed = equip({ ...p, ...approach(p, mirror.key) }, command)!;
  expect(bonus(gear(dressed).look)).toBe(8);
  expect(
    parseCommand(
      JSON.stringify({
        ...command,
        revision: 0,
        look: { ...command.look, face: 99 },
      }),
    ),
  ).toBeNull();
  const fill = { type: "provision", key: fridge.key, food: "berries" } as const;
  expect(equip(p, fill)).toBeUndefined();
  let player: import("../src/shared/layout.js").Player = {
    ...dressed,
    ...approach(p, fridge.key),
  };
  for (let i = 0; i < coolerLimit; i++) player = equip(player, fill)!;
  expect(equip(player, fill)).toBeUndefined();
  const moved = decide(
    { revision: 0, light: true, player },
    { type: "plan", plan: 1, index: 0, revision: 0 },
    now,
  );
  if (moved?.type !== "playerChanged") throw Error();
  expect(gear(moved.player).look).toEqual(command.look);
  const cmd = { type: "snack", index: 0, revision: 1 } as const;
  const eaten = decide(
    { revision: 1, light: true, player: moved.player },
    cmd,
    now,
  );
  if (eaten?.type !== "playerChanged") throw Error();
  expect(gear(eaten.player).cooler.length).toBe(coolerLimit - 1);
  expect(eaten.player.life?.ate).toBe(true);
  expect(
    decide({ revision: 2, light: true, player: eaten.player }, cmd, now),
  ).toBeNull();
});

test.skipIf(!database)(
  "a single hero syncs across account sessions and logout revokes one",
  async () => {
    const origin = "http://localhost:3000";
    const server = await launch(database!, origin, 0);
    try {
      const base =
        "http://127.0.0.1:" +
        (server.server.address() as import("node:net").AddressInfo).port;
      const login = "tester" + Date.now(),
        password = crypto.randomUUID();
      const post = (action: string, cookie = "", data: object = {}) =>
        fetch(base + "/lobby", {
          method: "POST",
          headers: { origin, cookie, "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...data }),
        });
      const session = async (action: string) => {
        const res = await post(action, "", { login, password });
        expect(res.status).toEqual(204);
        return res.headers.get("set-cookie")!.split(";")[0];
      };
      const one = await session("register");
      expect(
        (await post("login", "", { login, password: "wrong1234" })).status,
      ).toBe(401);
      const two = await session("login");
      expect(one).not.toEqual(two);
      const { scope } = await (await post("list", one)).json();
      expect((await post("choose", one, { slot: 4, scope })).status).toBe(400);
      expect(
        (await post("choose", one, { slot: 1, scope: "invalid" })).status,
      ).toBe(403);
      expect(
        (await post("choose", one, { slot: 1, scope, name: "Test", face: 1 }))
          .status,
      ).toBe(400);
      expect(
        (await post("choose", one, { slot: 0, scope, name: "", face: 1 }))
          .status,
      ).toBe(400);
      expect(
        (await post("choose", one, { slot: 0, scope, name: "Ира", face: 1 }))
          .status,
      ).toBe(204);
      const join = async (cookie: string, slot: number) => {
        const ws = new WebSocket(
          base.replace("http", "ws") + "/play?slot=" + slot + "&scope=" + scope,
          { origin, headers: { cookie } },
        );
        const [raw] = await once(ws, "message");
        expect(JSON.parse(raw.toString()).state).toMatchObject({
          revision: 1,
          player: { name: "Ира", gear: { look: { face: 1 } } },
        });
        return ws;
      };
      const a = await join(one, 0),
        b = await join(two, 0);
      const updates = Promise.all([once(a, "message"), once(b, "message")]);
      a.send(JSON.stringify({ type: "walk", x: 0.5, z: 0, revision: 1 }));
      for (const [raw] of await updates)
        expect(JSON.parse(raw.toString()).state.player.completed).toEqual([
          "walk",
        ]);
      const list = await (await post("list", two)).json();
      expect(list.profiles).toHaveLength(1);
      expect(list.profiles[0].count).toBe(1);
      const closed = once(a, "close");
      await post("logout", one);
      await closed;
      expect((await post("list", one)).status).toBe(401);
      expect((await post("list", two)).status).toBe(200);
      b.close();
    } finally {
      await server.stop();
    }
  },
  20000,
);

import { studio, starterFinish } from "../src/shared/flat.js";
test("studio routes reach every furnishing and respect the WC walls", () => {
  const p = { ...spawn, x: 0, z: 0, plan: studio, decor: { 0: starterFinish } };
  expect(problem(studio, 0, starterFinish, p, p.decor)).toBeUndefined();
  for (const item of things(p))
    expect(item.near || approach(p, item.key)).toBeTruthy();
  expect(route(studio, p, { x: 2, z: 0.5 }, p.decor)).toEqual([]);
  expect(problem(studio, 2, starterFinish, p, p.decor)).toBe("edge");
  expect(
    problem(studio, 0, { ...starterFinish, items: [["seat", 2, 0.5, 0]] }, p),
  ).toBe("overlap");
  const moved = decide(
    { player: p, revision: 0, light: true },
    { type: "plan", plan: 0, index: 0, revision: 0 },
  );
  if (moved?.type !== "playerChanged") throw Error();
  const back = decide(
    { player: moved.player, revision: 1, light: true },
    { type: "plan", plan: studio, index: 0, revision: 1 },
  );
  expect(back).toMatchObject({
    player: { plan: studio, decor: { 0: starterFinish } },
  });
});

import { presence } from "../src/server/neighbors.js";
import { transit, address } from "../src/shared/building.js";
test("private doors, lift proximity and floor-scoped neighbors", () => {
  const p = {
    ...spawn,
    plan: studio,
    unit: 1,
    x: 0,
    z: 2.5,
    until: 0,
    decor: { 0: starterFinish },
  };
  const hall = transit(p, { type: "exit" }, 5000)!;
  expect(hall.x).toBe(-10.5);
  expect(
    transit({ ...hall, x: -4.5 }, { type: "enter", door: 1 }, 5000),
  ).toBeUndefined();
  expect(transit(hall, { type: "lift", floor: 2 }, 5000)).toBeUndefined();
  const other = transit({ ...hall, x: 0 }, { type: "lift", floor: 2 }, 5000)!;
  expect(
    transit({ ...other, x: -10.5 }, { type: "enter", door: 0 }, 5000),
  ).toBeUndefined();
  expect(transit(hall, { type: "enter", door: 0 }, 5000)).toMatchObject(p);
  expect(address(17)).toEqual({ block: 2, floor: 1, door: 0 });
  expect(
    decide(
      { revision: 0, player: hall, light: true },
      { type: "plan", plan: 0, index: 0, revision: 0 },
    ),
  ).toBeNull();
  const near = presence(() => {});
  near.update("a", hall);
  expect(near.update("b", { ...hall, unit: 2 })[0]).toEqual({
    id: 1,
    name: hall.name ?? "•",
    x: -10.5,
    z: -1,
    look: expect.any(Object),
    wave: 0,
  });
  expect(near.update("c", { ...hall, unit: 17 })).toEqual([]);
  expect(near.update("a", other)).toEqual([]);
  expect(near.update("b", { ...hall, unit: 2 })).toEqual([]);
});
import {
  ahead,
  rideMs,
  doorstep,
  joinPoint,
  doorPositions,
} from "../src/shared/building.js";
test("a doorway watches one public floor without revealing its occupant", () => {
  const events: { owner: string; floor: number; names: string[] }[] = [];
  const pool = presence((owner, floor, list) =>
    events.push({ owner, floor, names: list.map((a) => a.name) }),
  );
  const p = { ...spawn, name: "Аня", x: 0, z: 2.5, unit: 1, plan: studio };
  const hall = transit({ ...p, unit: 2, name: "Боря" }, { type: "exit" }, 100)!;
  pool.update("private", p);
  expect(pool.update("b", hall)).toEqual([]);
  expect(events).toContainEqual({
    owner: "private",
    floor: 1,
    names: ["Боря"],
  });
  expect(pool.preview("private")?.list).toHaveLength(1);
  pool.leave("b");
  expect(events.at(-1)).toEqual({ owner: "private", floor: 1, names: [] });
  pool.update("private", { ...p, z: 0 });
  expect(pool.preview("private")?.floor).toBe(1);
  pool.leave("private");
  expect(pool.preview("private")).toBeUndefined();
  expect(transit(hall, { type: "selectFloor", floor: 3 }, 100)).toBeUndefined();
  const lift = { ...hall, x: 0 };
  expect(ahead(lift)).toBe(2);
  const chosen = transit(lift, { type: "selectFloor", floor: 3 }, 100)!;
  pool.update("b", chosen);
  expect(pool.preview("b")?.floor).toBe(3);
  const ride = transit(chosen, { type: "lift", floor: 3 }, 100)!;
  expect(ride.until).toBe(100 + rideMs);
  expect(transit(ride, { type: "lift", floor: 2 }, 200)).toBeUndefined();
  expect(
    parseCommand('{"type":"selectFloor","floor":7,"revision":1}'),
  ).toBeNull();
});
test("all four thresholds meet the landing without overlapping rooms", () => {
  for (const plan of [studio, ...shapes.map((_, i) => i * 720)]) {
    const door = doorstep(plan);
    for (const [index, x] of doorPositions(plan).entries()) {
      const offset = joinPoint(plan, index + 1);
      expect(offset.x + x).toBe(door.x);
      expect(offset.z - 2.625).toBe(
        Math.max(...flat(plan).map((cell) => cell.z)) + 3,
      );
    }
  }
});
import {
  houses,
  project,
  projectId,
  validProject,
  detached,
} from "../src/shared/houses.js";
import { area, radius } from "../src/shared/building.js";
test("all legacy plans and 8 building families share one footprint contract", () => {
  for (let plan = 0; plan < count; plan++)
    if (!validProject(plan)) throw Error(String(plan));
  expect(houses).toHaveLength(8);
  for (const [kind, h] of houses.entries())
    for (const f of h.forms) {
      const original = projectId(kind, f, 0, 0);
      expect(project(original).kind).toBe(kind);
      expect(detached(original)).toBe(kind < 5);
      for (let tier = 0; tier < 4; tier++) {
        const id = projectId(kind, f, 0, tier);
        expect(validProject(id)).toBe(true);
        expect(area(id)).toBeCloseTo(
          area(original) +
            (tier >= 2
              ? h.extra * 6 * flat(original).filter((c) => c.z === 0).length
              : 0),
        );
        expect(route(id, entry(id, 0), doorstep(id)).length).toBeGreaterThan(0);
        expect(doorstep(id)).toEqual(doorstep(id + 719));
        const doors = doorPositions(id);
        for (const d of doors)
          expect(Math.abs(d)).toBeLessThan(radius(id) - 0.5);
        expect(
          parseCommand(
            JSON.stringify({ type: "plan", plan: id, index: 5, revision: 0 }),
          ),
        ).toBeNull();
      }
    }
  for (const bad of [count, 999999, 100000 + 720, 180000, 20001, -1, 1.2])
    expect(validProject(bad)).toBe(false);
});
test("gardens are private and detached from lifts, block geometry separates zones", () => {
  const plan = projectId(0, 0, 0, 3),
    p = { ...spawn, unit: 12, plan, ...doorstep(plan) };
  const yard = transit(p, { type: "exit" }, 100)!;
  expect(yard.x).toBe(0);
  expect(ahead(p)).toBeUndefined();
  expect(transit(yard, { type: "lift", floor: 3 }, 500)).toBeUndefined();
  expect(transit(yard, { type: "enter", door: 0 }, 500)).toMatchObject(p);
  const pool = presence(() => {});
  pool.update("a", yard);
  expect(pool.update("b", { ...yard, unit: 11 })).toEqual([]);
  pool.update("a", { ...yard, plan: 0 });
  expect(pool.update("b", { ...yard, unit: 11, plan: 1 })).toHaveLength(1);
  expect(pool.update("b", { ...yard, unit: 11, plan: 720 })).toEqual([]);
});
test("furnishings in a new wing survive a studio and a smaller house", () => {
  const wide = projectId(0, 0, 0, 2);
  const finish: import("../src/shared/flat.js").Finish = {
    paint: 1,
    items: [["seat", 1, -4, 0]],
  };
  let p: import("../src/shared/layout.js").Player = {
    ...spawn,
    unit: 7,
    plan: wide,
    decor: { 0: finish },
  };
  for (const plan of [studio, 0, wide]) {
    const result = decide(
      { revision: 0, light: true, player: p },
      { type: "plan", plan, index: 0, revision: 0 },
      100,
    );
    if (result?.type !== "playerChanged") throw Error("move failed");
    p = result.player;
    expect(p.unit).toBe(7);
    if (plan === 0) expect(p.decor?.[0]).toBeUndefined();
  }
  expect(p.decor?.[0]).toEqual(finish);
});
