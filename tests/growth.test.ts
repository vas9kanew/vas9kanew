import { expect, test } from "vitest";
import { habit, profile, train } from "../src/shared/growth.js";
import { dayOf, lifeAt, caloriesPerDay } from "../src/shared/life.js";
import { spawn, type Player } from "../src/shared/layout.js";
import { decide, parseCommand } from "../src/shared/world.js";
const veteran: Player = {
  ...spawn,
  plan: 0,
  completed: ["walk", "eat", "dress", "provision", "snack"],
  life: lifeAt(undefined, 0),
};
test("existing lessons and paid shifts count independently of habits", () => {
  expect(profile(veteran)).toMatchObject({ level: 2, free: 1, xp: 50 });
  const last = {
    id: 1,
    role: "pack" as const,
    started: 0,
    ends: 15000,
    wage: 12,
    road: 1,
  };
  expect(
    profile({
      ...veteran,
      career: { paidAt: 15000, last, experience: 4, earned: 48 },
    }),
  ).toMatchObject({ level: 3, xp: 130 });
  expect(train(spawn, "food")).toBeUndefined();
});
test("two distinct dishes, rest and style pay once each per game day", () => {
  let g = habit(undefined, 0, "nuts");
  g = habit(g, 0, "nuts");
  expect(g.earned).toBeUndefined();
  for (const a of ["oats", "fish", "rest", "style", "style", "rest"] as const)
    g = habit(g, 0, a);
  expect(g.earned).toBe(15);
  expect(habit(g, 1, "style").earned).toBe(20);
  const wake = lifeAt({ ...lifeAt(undefined, 0), sleepUntil: 8000 }, 1500000);
  expect(wake.growth?.today?.day).toBe(dayOf(8000));
  expect(lifeAt(wake, 1501000).growth?.earned).toBe(5);
});
test("training validates points, caps, revision, and only affects the future", () => {
  const cmd = { type: "train", talent: "food", revision: 0 } as const;
  expect(parseCommand(JSON.stringify(cmd))).toEqual(cmd);
  for (const invalid of [
    { xp: 5 },
    { talent: "unknown" },
    { talent: ["food"] },
  ])
    expect(parseCommand(JSON.stringify({ ...cmd, ...invalid }))).toBeNull();
  const e = decide({ player: veteran, revision: 0, light: true }, cmd, 100000);
  if (e?.type !== "playerChanged") throw Error();
  const next = { player: e.player, light: true, revision: 1 };
  expect(decide(next, cmd, 100000)).toBeNull();
  expect(decide(next, { ...cmd, revision: 1 }, 100000)).toBeNull();
  const life = e.player.life!;
  expect(life.calories).toEqual(lifeAt(veteran.life, 100000).calories);
  expect(caloriesPerDay(life)).toBe(3800);
  expect(lifeAt(life, 200000).calories).toBeGreaterThan(
    lifeAt(veteran.life, 200000).calories,
  );
  expect(train(e.player, "reset")).toMatchObject({ food: 0 });
  const max = { ...life, growth: { earned: 500, energy: 3 } };
  expect(train({ ...veteran, life: max }, "energy")).toBeUndefined();
  expect(lifeAt(max, 200000).energy).toBeGreaterThan(
    lifeAt(life, 200000).energy,
  );
});
