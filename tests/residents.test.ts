import { test, expect, vi } from "vitest";
import * as T from "three";
import { hero } from "../src/client/hero.js";
import { residents, responder } from "../src/shared/residents.js";
import { gear } from "../src/shared/gear.js";
import { spawn } from "../src/shared/layout.js";
import { transit } from "../src/shared/building.js";
import { presence } from "../src/server/neighbors.js";
import { dayMinutes } from "../src/shared/life.js";

test("wave animates shoulder and elbow on stationary snapshots, resets and does not replay", () => {
  const frames = new Map<number, FrameRequestCallback>();
  let ticket = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    frames.set(++ticket, cb);
    return ticket;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  const frame = (at: number) => {
    for (const [id, fn] of [...frames]) {
      frames.delete(id);
      fn(at);
    }
  };
  try {
    const scene = new T.Group(),
      move = hero(
        scene,
        () => {},
        () => {},
      );
    move(spawn, true, 10000);
    const right = scene.getObjectByName("rightShoulder")!;
    expect(right.rotation.z).toBeCloseTo(0);
    const p = { ...spawn, wave: 10000 };
    move(p, false, 10000);
    const t = performance.now();
    frame(t + 540);
    expect(right.rotation.z).toBeLessThan(-1.5);
    const elbow = right.children.find((o) => o instanceof T.Group)!;
    const raised = elbow.rotation.z;
    move(p, false, 10600);
    expect(frames.size).toBe(1);
    frame(t + 790);
    expect(Math.abs(elbow.rotation.z - raised)).toBeGreaterThan(0.15);
    frame(t + 2500);
    expect(right.rotation.z).toBeCloseTo(0);
    expect(frames.size).toBe(0);
    move(p, false, 13000);
    expect(frames.size).toBe(0);
    move(
      { ...p, wave: 14000, gear: { ...gear(spawn), left: "", right: "book" } },
      false,
      14000,
    );
    frame(performance.now() + 500);
    expect(scene.getObjectByName("leftShoulder")!.rotation.z).toBeGreaterThan(
      1.5,
    );
    move(spawn, true);
    expect(frames.size).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});
test("daily routes are continuous through midnight, cross at the stripes and satisfy needs", () => {
  const visits = residents(3, 0).map(() => new Set<string>());
  for (let t = 0; t < dayMinutes * 1000; t += 1000) {
    const next = residents(3, t + 1000);
    for (const [i, n] of residents(3, t).entries()) {
      visits[i].add(n.activity);
      if (
        Math.hypot(n.x - next[i].x, n.z - next[i].z) > 2.13 ||
        (Math.abs(n.z) < 2.1 && Math.abs(n.x) > 1.35) ||
        Math.abs(n.z) > 5 ||
        n.energy <= 0 ||
        n.energy > 100 ||
        n.food <= 0 ||
        n.food > 100
      )
        throw Error(JSON.stringify(n));
    }
  }
  for (const seen of visits)
    for (const action of ["walk", "sleep", "eat", "rest"])
      expect(seen.has(action)).toBe(true);
  expect(residents(3, 0)).toEqual(residents(3, dayMinutes * 1000));
});
test("the street receives a single nearby reply and repeated greetings are throttled", () => {
  const now = 720000;
  const near = residents(1, now).find((n) => n.activity !== "sleep")!;
  const player = {
    ...spawn,
    x: near.x,
    z: near.z,
    unit: 1,
    hall: { floor: 0, x: 0, z: 0 },
  };
  const hello = transit(player, { type: "wave" }, now)!;
  expect(hello.reply).toBe(near.id);
  expect(transit(hello, { type: "wave" }, now + 2500)).toBeUndefined();
  expect(responder(1, now, { x: 52, z: 4 })).toBeUndefined();
  const zone = presence(() => {});
  zone.update("one", hello);
  expect(zone.update("two", { ...player, unit: 2 })[0]).toMatchObject({
    wave: now,
    reply: near.id,
  });
});

import { visitors } from "../src/client/neighbors.js";
test("a remote stationary avatar waves once and its animation stops on disconnect", () => {
  const scene = new T.Group();
  const frames = new Map<number, FrameRequestCallback>();
  let serial = 0;
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => ({ fillRect() {}, fillText() {} }),
    }),
  });
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frames.set(++serial, fn);
    return serial;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  try {
    const apply = visitors(
      scene,
      () => {},
      () => 50000,
    );
    const friend = {
      id: 5,
      x: 1,
      z: 2,
      name: "Lena",
      look: gear(spawn).look,
      wave: 0,
    };
    apply([friend]);
    const update = { ...friend, wave: 50000 };
    apply([update]);
    expect(frames.size).toBe(1);
    const [id, fn] = [...frames][0];
    frames.delete(id);
    fn(performance.now() + 800);
    expect(scene.getObjectByName("rightShoulder")!.rotation.z).toBeLessThan(
      -1.5,
    );
    apply([update]);
    expect(frames.size).toBe(1);
    apply([]);
    expect(frames.size).toBe(0);
    expect(scene.children).toHaveLength(0);
  } finally {
    vi.unstubAllGlobals();
  }
});
