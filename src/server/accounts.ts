import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import type { Express, Request } from "express";
import express from "express";
import type { storage } from "./storage.js";
import { validName, progress, type Profile } from "../shared/intro.js";
import { gear } from "../shared/gear.js";
import { lifeAt } from "../shared/life.js";
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const character = (owner: string, slot: number) =>
  slot === 0 ? owner : hash("character/" + slot + "/" + owner);
export function slotOf(url: string) {
  if (url === "/play") return 0;
  const match = /^\/play\?slot=(0)&scope=[a-f0-9]{64}$/.exec(url);
  return match ? Number(match[1]) : -1;
}
const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
export function accounts(
  app: Express,
  db: ReturnType<typeof storage>,
  origin: string,
  disconnect: (session: string) => void,
) {
  const sessions = new Map<string, number>();
  let running = 0;
  const member = (req: Request) =>
    req.headers.cookie?.match(/(?:^|; *)member=([a-f0-9]{64})(?:;|$)/)?.[1];
  const guest = (req: Request) =>
    req.headers.cookie?.match(/(?:^|; *)firstLight=([a-f0-9]{64})(?:;|$)/)?.[1];
  async function identity(req: Request) {
    const token = member(req);
    if (token) {
      const session = hash(token);
      const user = await db.member(session);
      return user
        ? { owner: user.owner, account: user.login, session }
        : undefined;
    }
    const token0 = guest(req);
    return token0
      ? { owner: hash(token0), account: null, session: "" }
      : undefined;
  }
  const options = {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: origin.startsWith("https:"),
    maxAge: 30 * 86400000,
  };
  app.post("/lobby", express.json({ limit: "2kb" }), async (req, res) => {
    if (req.headers.origin !== origin) return res.sendStatus(403);
    res.set("Cache-Control", "no-store");
    const { action, login, password, slot } = req.body ?? {};
    if (action === "logout") {
      const token = member(req);
      if (token) {
        const id = hash(token);
        await db.signOut(id);
        disconnect(id);
      }
      res.clearCookie("member");
      return res.sendStatus(204);
    }
    if (action === "register" || action === "login") {
      if (
        typeof login !== "string" ||
        !/^[-_a-zA-Z0-9а-яА-ЯёЁ]{3,24}$/.test(login) ||
        typeof password !== "string" ||
        password.length < 8 ||
        password.length > 128
      )
        return res.sendStatus(400);
      const key =
        (req.ip ?? "") +
        "/" +
        (action === "login" ? login.toLowerCase() : "register");
      if ((sessions.get(key) ?? 0) >= 20 || running >= 4)
        return res.sendStatus(429);
      sessions.set(key, (sessions.get(key) ?? 0) + 1);
      const name = login.toLowerCase();
      running++;
      try {
        const user = await db.user(name);
        const salt = user?.salt ?? randomBytes(16).toString("hex");
        const secret = await derive(password, salt);
        const owner = user?.owner ?? randomBytes(32).toString("hex");
        if (action === "register") {
          const guestIdentity = await identity(req);
          if (guestIdentity?.account) return res.sendStatus(403);
          if (
            guestIdentity &&
            req.body.scope !== hash("scope/" + guestIdentity.owner)
          )
            return res.sendStatus(403);
          if (
            user ||
            !(await db.register(
              name,
              owner,
              salt,
              secret.toString("hex"),
              guestIdentity?.owner,
            ))
          )
            return res.sendStatus(409);
        } else if (
          !user ||
          !timingSafeEqual(secret, Buffer.from(user.secret, "hex"))
        )
          return res.sendStatus(401);
        const token = randomBytes(32).toString("hex");
        await db.signIn(hash(token), owner);
        res.cookie("member", token, options);
        return res.sendStatus(204);
      } finally {
        running--;
      }
    }
    const id = await identity(req);
    if (!id) return res.sendStatus(401);
    const scope = hash("scope/" + id.owner);
    if (action === "check" || action === "choose") {
      if (req.body.scope !== scope) return res.sendStatus(403);
      if (action === "check") return res.sendStatus(204);
      if (
        slot !== 0 ||
        !validName(req.body.name) ||
        ![0, 1, 2].includes(req.body.face)
      )
        return res.sendStatus(400);
      if (!id.account && !(await db.hasRoom(id.owner)))
        return res.sendStatus(401);
      await db.ensure(character(id.owner, slot), slot);
      if (!(await db.customize(id.owner, req.body.name, req.body.face)))
        return res.sendStatus(401);
      return res.sendStatus(204);
    }
    if (action !== "list") return res.sendStatus(400);
    const profiles: Profile[] = [];
    const keys = [id.owner];
    let rows = await db.profiles(keys);
    if (id.account && !rows.length) {
      await db.restoreLegacy(id.owner, [
        character(id.owner, 1),
        character(id.owner, 2),
      ]);
      rows = await db.profiles(keys);
    }
    for (const { owner_hash, player } of rows) {
      if (!player) continue;
      const slot = keys.indexOf(owner_hash);
      profiles.push({
        slot,
        name: player.name,
        look: gear(player).look,
        count: progress({ ...player, life: lifeAt(player.life, Date.now()) })
          .size,
        plan: player.plan ?? 0,
      });
    }
    res.json({ account: id.account, profiles, scope });
  });
  return { identity, reset: () => sessions.clear() };
}
