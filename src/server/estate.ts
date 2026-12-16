import type { PoolClient } from "pg";
import {
  approved,
  resolve,
  upgrade,
  type Site,
  type Estate,
} from "../shared/estate.js";
import { detached } from "../shared/houses.js";
import { flat, original, entry } from "../shared/flat.js";
import { lifeAt } from "../shared/life.js";
import { decide, type State } from "../shared/world.js";

export async function manage(
  db: PoolClient,
  state: State,
  c: Estate & { revision: number },
  now = Date.now(),
) {
  const p = state.player,
    unit = p?.unit;
  if (
    !p ||
    !unit ||
    state.revision !== c.revision ||
    p.hall ||
    p.until > now ||
    lifeAt(p.life, now).sleepUntil > now
  )
    return null;
  let player = { ...p };
  let id = c.site;
  if (c.action === "build") {
    if (id || !approved.includes(c.value) || (p.owned?.length ?? 0) >= 8)
      return null;
    const row = await db.query(
      "INSERT INTO sites(builder,plan,floors,ready) VALUES($1,$2,$3,$4) RETURNING id",
      [unit, c.value, detached(c.value) ? 1 : 4, now + 4000],
    );
    id = row.rows[0].id;
    player.owned = [...(p.owned ?? []), id];
  }
  const row = (
    await db.query(
      "SELECT *,builder=$2 AS mine FROM sites WHERE id=$1 FOR UPDATE",
      [id, unit],
    )
  ).rows[0];
  if (!row || (!row.mine && detached(row.plan))) return null;
  let s: Site = {
    id,
    plan: row.plan,
    mine: row.mine,
    floors: row.floors,
    sections: row.sections,
    ready: Number(row.ready),
    taken: [],
  };
  const here = p.lease?.site === id;
  if (c.action === "finish") {
    if (!s.mine || !s.ready || now < s.ready) return null;
    s.ready = 0;
  } else if (c.action === "move") {
    const home = resolve(s, c.value);
    if (!home || p.upstairs) return null;
    if (
      (
        await db.query("SELECT 1 FROM leases WHERE site=$1 AND slot=$2", [
          id,
          c.value,
        ])
      ).rowCount
    )
      return null;
    const index = flat(home.plan).findIndex((q) => q.id === 5);
    const result = decide(
      state,
      {
        type: "plan",
        plan: home.plan,
        index: Math.max(index, 0),
        revision: c.revision,
      },
      now,
    );
    if (result?.type !== "playerChanged") return null;
    await db.query(
      "INSERT INTO leases(tenant,site,slot) VALUES($1,$2,$3) ON CONFLICT(tenant) DO UPDATE SET site=excluded.site,slot=excluded.slot",
      [unit, id, c.value],
    );
    player = { ...result.player, owned: p.owned, lease: home.lease };
  } else if (c.action === "stairs") {
    if (!here || !detached(s.plan) || s.floors !== 2 || !s.mine) return null;
    const blank = Object.fromEntries(
      flat(s.plan).map(({ id }) => [id, { ...original(id), items: [] }]),
    );
    // Keep the inactive storey at its site. Only the active one travels over the socket.
    const saved = (
      await db.query("SELECT contents FROM storeys WHERE site=$1", [id])
    ).rows[0]?.contents;
    if (p.upstairs && !saved) return null;
    await db.query(
      "INSERT INTO storeys VALUES($1,$2) ON CONFLICT(site) DO UPDATE SET contents=excluded.contents",
      [id, { decor: p.decor ?? {}, used: p.used }],
    );
    player = {
      ...p,
      ...entry(
        s.plan,
        flat(s.plan).findIndex((q) => q.id === 5),
      ),
      path: undefined,
      upstairs: !p.upstairs,
      decor: saved?.decor ?? blank,
      used: saved?.used,
    };
  } else if (c.action !== "open" && c.action !== "build") {
    const next = upgrade(s, c.action);
    if (!next) return null;
    s = next;
    if (here && detached(s.plan)) player.plan = s.plan;
  }
  if (
    s.mine &&
    c.action !== "open" &&
    c.action !== "move" &&
    c.action !== "stairs" &&
    c.action !== "build"
  )
    await db.query(
      "UPDATE sites SET plan=$2, floors=$3, sections=$4, ready=$5 WHERE id=$1",
      [id, s.plan, s.floors, s.sections, s.ready],
    );
  if (here && player.lease)
    player.lease = { ...player.lease, floors: s.floors };
  s.taken = (
    await db.query("SELECT slot FROM leases WHERE site=$1", [id])
  ).rows.map((r) => r.slot);
  player.site = s;
  return {
    type: "playerChanged" as const,
    player,
    revision: state.revision + 1,
  };
}
