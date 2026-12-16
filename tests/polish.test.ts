import { test, expect } from "vitest";
import * as T from "three";
import { batchPaint } from "../src/client/batch.js";
import { presence } from "../src/server/neighbors.js";
import { spawn } from "../src/shared/layout.js";
import {
  compactProtocol,
  liveProtocol,
  type Reply,
} from "../src/shared/world.js";
import { launch } from "../src/server/core.js";
import { hash } from "../src/server/accounts.js";
import { randomBytes } from "node:crypto";
import { Pool } from "pg";
import { WebSocket } from "ws";

test("static paint combines surfaces without baking glass, lights or moving groups", () => {
  const root = new T.Group();
  const box = (color: number) =>
    new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ color }));
  const a = box(0xff0000),
    b = box(0x00ff00),
    lamp = box(0x123456),
    glass = box(0xffffff),
    door = new T.Group();
  b.position.x = 4;
  lamp.material.emissive.set(0xffae3a);
  glass.material.transparent = true;
  door.add(box(0xffffff));
  root.add(a, b, lamp, glass, door);
  batchPaint(root);
  expect(root.children).toHaveLength(4);
  expect(root.children.slice(0, 3)).toEqual([lamp, glass, door]);
  const g = (root.children[3] as T.Mesh).geometry;
  g.computeBoundingBox();
  expect(g.boundingBox!.max.x).toBe(4.5);
  expect(g.attributes.color.getX(0)).toBe(1);
  expect(g.attributes.color.getY(24)).toBe(1);
});

test("motion reaches only the shared landing and its doorway viewers", () => {
  const changes: string[] = [];
  const hub = presence(
    () => {},
    (owner, _, person) => {
      changes.push(owner);
      expect(person).not.toHaveProperty("coins");
    },
  );
  const p = {
    ...spawn,
    unit: 1,
    plan: 0,
    coins: 70,
    x: -4,
    z: -1,
    hall: { floor: 1, x: 0, z: 0 },
  };
  hub.update("walker", p);
  hub.update("hall", { ...p, unit: 2 });
  hub.update("door", { ...p, unit: 3, hall: undefined });
  hub.update("away", { ...p, unit: 17 });
  hub.update("walker", { ...p, coins: 90 });
  expect(changes).toEqual([]);
  hub.update("walker", { ...p, x: -3 });
  expect(changes.sort()).toEqual(["door", "hall"]);
  hub.leave("door");
  hub.update("walker", p);
  expect(changes).toHaveLength(3);
});

const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "new and legacy sockets share a street and receive compatible movement updates",
  async () => {
    const origin = "http://localhost:3000",
      game = await launch(url!, origin, 0);
    const port = (game.server.address() as import("net").AddressInfo).port;
    const db = new Pool({ connectionString: url }),
      peers: WebSocket[] = [];
    const messages: Reply[][] = [];
    try {
      for (let i = 0; i < 3; i++) {
        const token = randomBytes(32).toString("hex");
        await db.query(
          "INSERT INTO rooms(owner_hash,light,player) VALUES($1,true,$2)",
          [
            hash(token),
            {
              ...spawn,
              x: 1,
              z: -4,
              plan: 0,
              unit: 1 + i,
              hall: { floor: 0, x: 0, z: 0 },
              coins: 85,
            },
          ],
        );
        const ws = new WebSocket(
          "ws://127.0.0.1:" + port + "/play",
          i === 1 ? [] : [i === 2 ? compactProtocol : liveProtocol],
          { headers: { origin, cookie: "firstLight=" + token } },
        );
        peers.push(ws);
        messages[i] = [];
        ws.on("message", (raw) => messages[i].push(JSON.parse(raw.toString())));
        await expect
          .poll(() => messages[i].some((m) => m.type === "snapshot"))
          .toBe(true);
      }
      await expect
        .poll(() =>
          messages[0].some(
            (m) => m.type === "neighbors" && m.list.length === 2,
          ),
        )
        .toBe(true);
      await expect
        .poll(() => messages[2].filter((m) => m.type === "neighbors").length)
        .toBe(1);
      messages.forEach((m) => (m.length = 0));
      peers[0].send(
        JSON.stringify({ type: "walk", x: 1.5, z: -4, revision: 0 }),
      );
      await expect
        .poll(() => messages[2].at(-1))
        .toEqual({ type: "position", floor: 0, id: 1, x: 1.5, z: -4 });
      await expect.poll(() => messages[1].length).toBe(1);
      await expect.poll(() => messages[0].length).toBe(1);
      messages.forEach((m) => (m.length = 0));
      peers[2].send(JSON.stringify({ type: "walk", x: 3, z: -4, revision: 0 }));
      await expect.poll(() => messages[0].length).toBe(1);
      await expect.poll(() => messages[1].length).toBe(1);
      expect(messages[0][0]).toMatchObject({
        type: "neighbor",
        floor: 0,
        person: { id: 3, x: 3 },
      });
      expect(messages[1][0]).toMatchObject({
        type: "neighbors",
        floor: 0,
        list: [{ id: 1 }, { id: 3, x: 3 }],
      });
      expect(JSON.stringify(messages[0])).not.toContain("coins");
      peers[2].close();
      await expect
        .poll(() => messages[0].at(-1))
        .toMatchObject({ type: "neighbors", list: [{ id: 2 }] });
    } finally {
      for (const ws of peers) ws.terminate();
      await game.stop();
      await db.end();
    }
  },
  30000,
);

test("position shortcut is reserved for coordinates, including for doorway viewers", () => {
  const sent: boolean[] = [];
  const hub = presence(
    () => {},
    (_owner, _floor, _person, _full, onlyPosition) => sent.push(onlyPosition),
  );
  const p = { ...spawn, unit: 1, plan: 0, hall: { floor: 1, x: 0, z: 0 } };
  hub.update("home", { ...p, hall: undefined });
  hub.update("guest", { ...p, unit: 2 });
  hub.update("guest", { ...p, unit: 2, x: 1 });
  hub.update("guest", { ...p, unit: 2, x: 1, wave: 100 });
  hub.update("guest", { ...p, unit: 2, x: 1, wave: 100, shirt: 3 });
  expect(sent).toEqual([true, false, false]);
});
