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
      expect(await next(ws)).toEqual({
        type: "snapshot",
        state: { player: null, light, revision },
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
      const both = Promise.all([next(first), next(second)]);
      for (const ws of [first, second]) ws.send(JSON.stringify(cmd));
      for (const msg of await both)
        expect(msg).toEqual({
          type: "snapshot",
          state: { player: null, light: false, revision: 1 },
        });
      await game.stop();
      expect(events).toEqual([
        { type: "lightChanged", target: room.lamp, on: false, revision: 1 },
      ]);
      game = await start();
      const resumed = await join(a, false, 1);
      await join(b);
      resumed.send(JSON.stringify({ ...cmd, on: true }));
      expect(await next(resumed)).toEqual({
        type: "snapshot",
        state: { player: null, light: false, revision: 1 },
      });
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
