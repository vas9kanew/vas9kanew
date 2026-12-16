import { presence } from "./neighbors.js";
import { accounts, character, slotOf } from "./accounts.js";
import express from "express";
import { createServer } from "node:http";
import { createHash, randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage.js";
import {
  liveProtocol,
  parseCommand,
  type Reply,
  type decide,
} from "../shared/world.js";

const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const ownerOf = (cookie = "") => {
  const token = cookie.match(/(?:^|; *)firstLight=([a-f0-9]{64})(?:;|$)/)?.[1];
  return token && hash(token);
};
function send(ws: WebSocket, data: Reply) {
  if (ws.readyState === WebSocket.OPEN)
    ws.send(
      JSON.stringify(
        data.type === "snapshot"
          ? { ...data, state: { ...data.state, serverNow: Date.now() } }
          : data,
      ),
    );
}
export async function launch(
  database: string,
  origin: string,
  port: number,
  changed?: (
    owner: string,
    event: NonNullable<ReturnType<typeof decide>>,
  ) => void,
) {
  const db = storage(database);
  await db.migrate();
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set(
      "Content-Security-Policy",
      "default-src 'self'; connect-src 'self' ws: wss:; frame-ancestors 'none'",
    );
    res.set("X-Content-Type-Options", "nosniff");
    next();
  });
  const activeSessions = new Map<WebSocket, string>();
  const auth = accounts(app, db, origin, (session) => {
    for (const [ws, id] of activeSessions) if (id === session) ws.terminate();
  });
  let creates = 0;
  const limiter = setInterval(() => {
    auth.reset();
    creates = 0;
  }, 60000);
  app.post("/session", async (req, res) => {
    if (req.headers.origin !== origin) return res.sendStatus(403);
    if (
      req.headers.cookie?.includes("member=") &&
      (await auth.identity(req))?.account
    )
      return res.sendStatus(204);
    const owner = ownerOf(req.headers.cookie);
    if (!owner || !(await db.hasRoom(owner))) {
      if (++creates > 120) return res.sendStatus(429);
      const token = randomBytes(32).toString("hex");
      await db.create(hash(token));
      res.cookie("firstLight", token, {
        httpOnly: true,
        sameSite: "strict",
        secure: origin.startsWith("https:"),
        maxAge: 31536000000,
      });
    }
    res.sendStatus(204);
  });
  app.get("/health", async (_req, res) => {
    await db.health();
    res.sendStatus(200);
  });
  app.use(express.static("dist"));
  app.use(((err, req, res, next) => {
    console.error(err.message);
    res.sendStatus(503);
  }) as express.ErrorRequestHandler);
  const server = createServer(app);
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const peers = new Map<WebSocket, string>();
  const rooms = new Map<string, Set<WebSocket>>();
  const neighbors = presence(
    (owner, floor, list) => {
      for (const peer of rooms.get(owner) ?? [])
        send(peer, { type: "neighbors", floor, list });
    },
    (owner, floor, person, full) => {
      for (const peer of rooms.get(owner) ?? []) {
        if (peer.protocol === liveProtocol)
          send(peer, { type: "neighbor", floor, person });
        else send(peer, { type: "neighbors", floor, list: full() });
      }
    },
  );
  const pending = new Set<WebSocket>();
  const heartbeat = setInterval(() => {
    for (const ws of peers.keys()) {
      if (pending.has(ws)) ws.terminate();
      else {
        pending.add(ws);
        ws.ping();
      }
    }
  }, 25000);
  server.on("upgrade", (req, socket, head) => {
    socket.on("error", () => socket.destroy());
    const slot = slotOf(req.url ?? "");
    if (slot < 0 || req.headers.origin !== origin) return socket.destroy();
    auth
      .identity(req as express.Request)
      .then((identity) => {
        if (!identity || socket.destroyed) return socket.destroy();
        if (
          req.url !== "/play" &&
          !req.url?.endsWith("scope=" + hash("scope/" + identity.owner))
        )
          return socket.destroy();
        const owner = character(identity.owner, slot);
        sockets.handleUpgrade(req, socket, head, (ws) => {
          if (identity.session) activeSessions.set(ws, identity.session);
          ws.on("error", () => ws.terminate());
          ws.on("close", () => {
            rooms.get(owner)?.delete(ws);
            if (!rooms.get(owner)?.size) {
              rooms.delete(owner);
              neighbors.leave(owner);
            }
            activeSessions.delete(ws);
            peers.delete(ws);
            pending.delete(ws);
          });
          ws.on("pong", () => pending.delete(ws));
          let count = 0,
            start = Date.now();
          db.read(owner)
            .then((state) => {
              if (!state || ws.readyState !== WebSocket.OPEN)
                return ws.close(1008);
              peers.set(ws, owner);
              if (!rooms.has(owner)) rooms.set(owner, new Set());
              rooms.get(owner)!.add(ws);
              send(ws, { type: "snapshot", state });
              const list = neighbors.update(owner, state.player);
              const extra = neighbors.preview(owner);
              if (extra) send(ws, { type: "neighbors", ...extra });
              if (state.player?.hall)
                send(ws, {
                  type: "neighbors",
                  floor: state.player.hall.floor,
                  list,
                });
              ws.on("message", async (data, binary) => {
                if (Date.now() - start >= 1000) {
                  count = 0;
                  start = Date.now();
                }
                if (++count > 10) return ws.close(1008);
                const command = !binary && parseCommand(data.toString());
                if (!command) return send(ws, { type: "invalid" });
                try {
                  const { state, event } = await db.apply(owner, command);
                  if (event) {
                    for (const peer of rooms.get(owner) ?? [])
                      send(peer, { type: "snapshot", state });
                    if (rooms.has(owner)) neighbors.update(owner, state.player);
                    changed?.(owner, event);
                  } else send(ws, { type: "snapshot", state });
                } catch (err) {
                  console.error(err);
                  ws.close(1011);
                }
              });
            })
            .catch(() => ws.close(1011));
        });
      })
      .catch(() => socket.destroy());
  });
  let running = false;
  const scheduler = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      for (const { owner, state } of await db.advance()) {
        if (!rooms.has(owner)) continue;
        for (const peer of rooms.get(owner) ?? [])
          send(peer, { type: "snapshot", state });
        neighbors.update(owner, state.player);
      }
    } catch (e) {
      console.error("City update", e);
    } finally {
      running = false;
    }
  }, 2000);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, resolve);
  });
  return {
    server,
    async stop() {
      clearInterval(scheduler);
      clearInterval(limiter);
      clearInterval(heartbeat);
      for (const ws of sockets.clients) ws.terminate();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await db.close();
    },
  };
}
