// Run after npm run build against an isolated, disposable test database.
import { strict as assert } from "node:assert";
import { randomBytes, randomInt } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Pool } from "pg";
import WebSocket from "ws";
import { launch } from "../build/server/core.js";
import { hash } from "../build/server/accounts.js";
import { storage } from "../build/server/storage.js";
import { compactProtocol as liveProtocol } from "../build/shared/world.js";
import { today } from "../build/shared/street.js";
const url = process.env.TEST_DATABASE_URL;
assert(
  url && url !== process.env.DATABASE_URL,
  "Set a separate TEST_DATABASE_URL",
);
const origin = "http://localhost:3999",
  game = await launch(url, origin, 0);
const pool = new Pool({ connectionString: url }),
  db = storage(url),
  peers = [];
const road = randomInt(180000, 200000) * 3 + 1;
const timings = {},
  bytes = {};
let publicBytes = 0,
  patches = 0;
async function connect(i) {
  const token = randomBytes(32).toString("hex"),
    owner = hash(token);
  await db.create(owner);
  await db.customize(owner, "Guest", 0);
  await pool.query(
    "UPDATE rooms SET player=player||$2::jsonb WHERE owner_hash=$1",
    [
      owner,
      {
        unit: (road - 1) * 16 + 1 + i,
        studioUnit: (road - 1) * 16 + 1 + i,
        hall: { floor: 0, x: 0, z: 0 },
        x: -4,
        z: -4,
        coins: 100,
      },
    ],
  );
  const ws = new WebSocket(
    "ws://127.0.0.1:" + game.server.address().port + "/play",
    liveProtocol,
    { headers: { origin, cookie: "firstLight=" + token } },
  );
  peers.push(ws);
  let receive, revision;
  const read = () =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("snapshot timeout")), 5000);
      receive = (r) => {
        clearTimeout(timer);
        resolve(r);
      };
    });
  const ready = read();
  ws.on("message", (raw) => {
    const msg = JSON.parse(raw);
    if (msg.type === "snapshot") {
      revision = msg.state.revision;
      receive({ size: raw.length, player: msg.state.player });
    } else if (msg.type === "neighbor" || msg.type === "position") {
      publicBytes += raw.length;
      patches++;
    }
  });
  await ready;
  return async (c) => {
    const before = revision,
      wait = read(),
      t = performance.now();
    ws.send(JSON.stringify({ ...c, revision }));
    const { size, player } = await wait;
    (timings[c.type] ??= []).push(performance.now() - t);
    (bytes[c.type] ??= []).push(size);
    assert.equal(revision, before + 1, c.type);
    if (c.type === "buy") assert.equal(player.quote.result, "sold");
  };
}
try {
  const clients = await Promise.all(
    Array.from({ length: 16 }, (_, i) => connect(i)),
  );
  const all = (c) => Promise.all(clients.map((send) => send(c)));
  await all({ type: "census" });
  for (let i = 0; i < 10; i++) {
    await all({ type: "walk", x: i % 2 ? -4 : -3.5, z: -4 });
    await delay(180);
  }
  await all({ type: "browse" });
  await all({ type: "buy", day: today(Date.now()), items: ["berries"], road });
  assert.equal(patches, 16 * 15 * 10);
  assert.equal(
    (
      await pool.query("SELECT count(*)::int AS n FROM sales WHERE road=$1", [
        road,
      ])
    ).rows[0].n,
    16,
  );
  for (const [type, t] of Object.entries(timings)) {
    t.sort((a, b) => a - b);
    console.log(type, {
      count: t.length,
      p50ms: +t[Math.ceil(t.length * 0.5) - 1].toFixed(1),
      p95ms: +t[Math.ceil(t.length * 0.95) - 1].toFixed(1),
      avgPrivateBytes: Math.round(
        bytes[type].reduce((a, b) => a + b) / t.length,
      ),
    });
  }
  console.log({ patches, publicBytes });
} finally {
  for (const ws of peers) ws.terminate();
  await game.stop();
  await pool.end();
  await db.close();
}
