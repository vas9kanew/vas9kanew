import { initialLook } from "../shared/intro.js";
import { studio, starterFinish } from "../shared/flat.js";
import { gear } from "../shared/gear.js";
import { spawn, type Player } from "../shared/layout.js";
import { lifeAt } from "../shared/life.js";
import { Pool } from "pg";
import { atDoor } from "../shared/building.js";
import { room, decide, type State, type Command } from "../shared/world.js";

import { manage } from "./estate.js";
import { roadNumber, gate } from "../shared/street.js";
import { trade } from "./market.js";
import { dispatchSchema, allocate } from "./sidejob.js";
import { work } from "./work.js";
import { initialFund } from "../shared/work.js";
import { blockPlan } from "../shared/houses.js";
import { exchange } from "./exchange.js";
import { release } from "./relief.js";
import { team } from "./team.js";
import { kitchen } from "./kitchen.js";
import { finishBatch } from "./production.js";
import { arrive } from "./delivery.js";
import { freight } from "./freight.js";
import { automatic, remember } from "./autonomy.js";
import { recommend, vacancies } from "./lodging.js";
import { cityStep, settleBlock, report } from "./citizens.js";
import { retailReport } from "./retail.js";
import { serviceSchema, services, completeRepair } from "./services.js";
import { balanceReport, review, reserveSchema } from "./balance/index.js";

const migrations = [
  `CREATE TABLE rooms (
 owner_hash text PRIMARY KEY, light boolean NOT NULL,
 revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0)
 )`,
  "ALTER TABLE rooms ADD COLUMN player jsonb",
  `CREATE TABLE accounts (login text PRIMARY KEY, owner text UNIQUE NOT NULL, salt text NOT NULL, secret text NOT NULL);
    CREATE TABLE logins (token text PRIMARY KEY,owner text NOT NULL REFERENCES accounts(owner),expires timestamptz NOT NULL);
    CREATE INDEX login_expiry ON logins(expires)`,
  "CREATE SEQUENCE apartment_unit AS integer",
  `CREATE TABLE sites(id serial PRIMARY KEY,builder integer NOT NULL,plan integer NOT NULL,floors integer NOT NULL,sections integer NOT NULL DEFAULT 1,ready bigint NOT NULL);
 CREATE TABLE leases(tenant integer PRIMARY KEY,site integer NOT NULL REFERENCES sites(id),slot integer NOT NULL, UNIQUE(site,slot))`,
  "CREATE TABLE storeys(site integer PRIMARY KEY REFERENCES sites(id), contents jsonb NOT NULL)",
  `CREATE TABLE markets(road integer PRIMARY KEY,day integer NOT NULL,stock jsonb NOT NULL,till bigint NOT NULL DEFAULT 0 CHECK(till>=0));
 CREATE TABLE sales(id serial PRIMARY KEY,buyer integer NOT NULL,revision integer NOT NULL,road integer NOT NULL REFERENCES markets(road),items jsonb NOT NULL,total integer NOT NULL CHECK(total>0),balance integer NOT NULL CHECK(balance>=0),paid_at bigint NOT NULL,UNIQUE(buyer,revision))`,
  `ALTER TABLE markets ADD COLUMN payroll bigint NOT NULL DEFAULT ${initialFund} CHECK(payroll+till>=0);
 CREATE TABLE shifts(id serial PRIMARY KEY, worker integer NOT NULL, road integer NOT NULL REFERENCES markets(road),role text NOT NULL,started_at bigint NOT NULL,ends_at bigint NOT NULL CHECK(ends_at>started_at),wage integer NOT NULL CHECK(wage>0),paid_at bigint CHECK(paid_at>=ends_at));
 CREATE UNIQUE INDEX outstanding_shift ON shifts(worker) WHERE paid_at IS NULL;
 CREATE INDEX shifts_by_market ON shifts(road,ends_at);`,
  `ALTER TABLE sites ADD COLUMN listed boolean NOT NULL DEFAULT true, ADD COLUMN income bigint NOT NULL DEFAULT 0 CHECK(income>=0);
  CREATE TABLE housing_payments(id serial PRIMARY KEY,tenant integer NOT NULL,site integer NOT NULL REFERENCES sites(id),rent integer NOT NULL CHECK(rent>=0),utilities integer NOT NULL CHECK(utilities>0),paid_at bigint NOT NULL);
  INSERT INTO sites(builder,plan,floors,ready) VALUES(0,${blockPlan(6)},4,0);`,
  `CREATE TABLE released_studios(address integer PRIMARY KEY,tenant integer UNIQUE);
 CREATE INDEX available_studios ON released_studios(address DESC) WHERE tenant IS NULL;
 INSERT INTO released_studios(address) SELECT tenant FROM leases;
 ALTER TABLE housing_payments ALTER COLUMN site DROP NOT NULL, ADD COLUMN studio integer, ADD CHECK ((site IS NULL) <> (studio IS NULL));
 CREATE INDEX rental_directory ON sites ((builder=0) DESC,id DESC) WHERE ready=0 AND listed AND plan>=900500;`,
  `CREATE SEQUENCE kitchen_offer AS integer;
 CREATE TABLE kitchens(road integer REFERENCES markets,owner integer,cash integer NOT NULL CHECK(cash>=0),profit integer DEFAULT 0 NOT NULL,completed int DEFAULT 0 NOT NULL,batch jsonb,offer text,ticket integer,PRIMARY KEY(road,owner),CHECK(batch IS NULL OR offer IS NULL));
 CREATE INDEX kitchen_jobs ON kitchens(road,ticket) WHERE offer IS NOT NULL;
 CREATE TABLE batches(shift integer PRIMARY KEY REFERENCES shifts,road integer NOT NULL,owner integer NOT NULL,day integer NOT NULL,meal text NOT NULL,materials integer NOT NULL,revenue integer NOT NULL,delivered bigint,FOREIGN KEY(road,owner) REFERENCES kitchens);
 CREATE INDEX daily_batches ON batches(road,day,meal);`,
  `CREATE TABLE communities(base integer PRIMARY KEY);
 CREATE TABLE city_clones(home integer NOT NULL,room integer NOT NULL,work integer NOT NULL,member jsonb NOT NULL,action text NOT NULL,due bigint NOT NULL,PRIMARY KEY(home,room));
 CREATE INDEX city_due ON city_clones(due,home,room);
 CREATE INDEX crew_due ON rooms (((player#>>'{member,auto,next}')::bigint)) WHERE player#>>'{member,auto,next}' IS NOT NULL;`,
  `CREATE TABLE freight_supply(hub integer,day integer,remaining jsonb NOT NULL,PRIMARY KEY(hub,day));
 CREATE TABLE freight_loads(id serial PRIMARY KEY,owner integer NOT NULL,hub integer NOT NULL,day integer NOT NULL,goods text NOT NULL,qty integer NOT NULL CHECK(qty IN (1,2)),paid integer NOT NULL CHECK(paid>0),bid integer NOT NULL CHECK(bid>0),departed bigint NOT NULL,due bigint NOT NULL CHECK(due>departed),sold bigint CHECK(sold>=due),FOREIGN KEY(hub,day) REFERENCES freight_supply);
 CREATE INDEX freight_active ON freight_loads(owner,due) WHERE sold IS NULL;
 CREATE INDEX freight_daily ON freight_loads(owner,day);
 CREATE INDEX freight_receipt ON freight_loads(owner,sold DESC,id DESC) WHERE sold IS NOT NULL;`,
  `CREATE TABLE delivery_orders(load integer PRIMARY KEY REFERENCES freight_loads(id),hub integer NOT NULL,road integer NOT NULL,fee integer NOT NULL CHECK(fee>0),seconds integer NOT NULL CHECK(seconds>0),worker integer,started bigint,ends bigint,received bigint CHECK(received>=ends));
 CREATE INDEX delivery_open ON delivery_orders(hub,load) WHERE worker IS NULL;
 CREATE UNIQUE INDEX delivery_worker ON delivery_orders(worker) WHERE worker IS NOT NULL AND received IS NULL;
 CREATE TABLE plant_stock(road integer,goods text,qty integer NOT NULL CHECK(qty>=0),PRIMARY KEY(road,goods));
 CREATE INDEX room_schedule ON rooms ((LEAST((player#>>'{member,auto,next}')::bigint,(player#>>'{haul,end}')::bigint)));
 DROP INDEX crew_due;`,
  `CREATE SEQUENCE restock_ticket AS integer;
 ALTER TABLE plant_stock ADD COLUMN request integer;
 UPDATE plant_stock SET request=nextval('restock_ticket') WHERE qty=0;
 CREATE TABLE plant_batches(id serial PRIMARY KEY,road integer NOT NULL,goods text NOT NULL,worker integer NOT NULL,food text NOT NULL,qty integer NOT NULL CHECK(qty>0),wage integer NOT NULL CHECK(wage>0),started bigint NOT NULL,ends bigint NOT NULL CHECK(ends>started),finished bigint CHECK(finished>=ends),FOREIGN KEY(road,goods) REFERENCES plant_stock);
 CREATE UNIQUE INDEX plant_machine ON plant_batches(road) WHERE finished IS NULL;
 CREATE UNIQUE INDEX plant_worker ON plant_batches(worker) WHERE finished IS NULL;
 CREATE INDEX plant_inbound ON delivery_orders(road) WHERE received IS NULL;
 CREATE INDEX plant_pending ON freight_loads(hub,goods) WHERE sold IS NULL;
 UPDATE markets SET stock='{"soup":0,"chocolate":0,"latte":0}'::jsonb || stock;
 DROP INDEX room_schedule;
 CREATE INDEX room_schedule ON rooms ((LEAST((player#>>'{member,auto,next}')::bigint,(player#>>'{haul,end}')::bigint,(player#>>'{production,end}')::bigint)));`,
  `ALTER TABLE markets ADD COLUMN retail jsonb, ADD COLUMN basis bigint NOT NULL DEFAULT 0 CHECK(basis>=0);
 ALTER TABLE plant_stock ADD COLUMN raw_cost bigint NOT NULL DEFAULT 0 CHECK(raw_cost>=0);
 ALTER TABLE plant_batches ADD COLUMN raw_cost bigint NOT NULL DEFAULT 0 CHECK(raw_cost>=0);
 UPDATE plant_stock SET raw_cost=qty*100*CASE goods WHEN 'salt' THEN 21 WHEN 'cocoa' THEN 28 ELSE 36 END;
 UPDATE plant_batches SET raw_cost=100*CASE goods WHEN 'salt' THEN 21 WHEN 'cocoa' THEN 28 ELSE 36 END WHERE finished IS NULL;
 UPDATE markets SET basis=700*(stock->>'soup')::int+1125*(stock->>'chocolate')::int+round(5500.0*(stock->>'latte')::int/6);`,
  `ALTER TABLE city_clones ADD COLUMN resident serial UNIQUE, ADD COLUMN rent_due bigint;
 CREATE INDEX resident_schedule ON city_clones (LEAST(due,rent_due),home,room);
 DROP INDEX city_due;`,
  serviceSchema,
  reserveSchema,
  `ALTER TABLE shifts ADD COLUMN released_at bigint, ADD COLUMN payout integer CHECK(payout>=0 AND payout<=wage), ADD COLUMN relief integer REFERENCES city_clones(resident),
  ADD CONSTRAINT single_settlement CHECK ((released_at IS NULL AND payout IS NULL AND relief IS NULL) OR (released_at IS NOT NULL AND payout IS NOT NULL AND paid_at IS NULL));
  DROP INDEX outstanding_shift;
  CREATE UNIQUE INDEX outstanding_shift ON shifts(worker) WHERE paid_at IS NULL AND released_at IS NULL;
  -- Move queued 0.0.25 endings back to their original start times (milliseconds by resident profile).
  UPDATE city_clones SET action='start',due=due-(ARRAY[405078,412992,417748,413819,406713,407127,415060,418876])[room]
   - CASE WHEN home%3=0 AND room IN (2,4,7) THEN 1 ELSE 0 END
  WHERE action='finish' AND room BETWEEN 1 AND 8;`,
  dispatchSchema,
];
export function storage(connectionString: string) {
  const pool = new Pool({
    connectionString,
    connectionTimeoutMillis: 5000,
    query_timeout: 8000,
  });
  pool.on("error", (err) => console.error("Idle connection", err.message));
  async function transaction<T>(
    run: (client: import("pg").PoolClient) => Promise<T>,
  ) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const value = await run(client);
      await client.query("COMMIT");
      return value;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  return {
    migrate: () =>
      transaction(async (db) => {
        await db.query("SELECT pg_advisory_xact_lock(7634231)");
        await db.query(
          "CREATE TABLE IF NOT EXISTS schema_history(version int PRIMARY KEY, applied timestamptz DEFAULT now())",
        );
        const { rows } = await db.query(
          "SELECT version FROM schema_history ORDER BY version",
        );
        if (
          rows.length > migrations.length ||
          rows.some((r, i) => r.version !== i + 1)
        )
          throw Error("Incompatible database");
        for (let i = rows.length; i < migrations.length; i++) {
          await db.query(migrations[i]);
          await db.query("INSERT INTO schema_history(version) VALUES ($1)", [
            i + 1,
          ]);
        }
      }),
    health: () => pool.query("SELECT revision FROM rooms LIMIT 1"),
    create: (owner: string) =>
      pool.query(
        "INSERT INTO rooms(owner_hash,light,player) VALUES ($1,$2,$3)",
        [
          owner,
          room.initialLight,
          {
            x: 0,
            z: 0,
            shirt: 0,
            until: 0,
            plan: studio,
            decor: { 0: starterFinish },
            life: lifeAt(undefined, Date.now()),
          },
        ],
      ),
    async user(login: string) {
      return (
        await pool.query(
          "SELECT owner,salt,secret FROM accounts WHERE login=$1",
          [login],
        )
      ).rows[0];
    },
    register: (
      login: string,
      owner: string,
      salt: string,
      secret: string,
      guest?: string,
    ) =>
      transaction(async (db) => {
        const inserted = await db.query(
          "INSERT INTO accounts VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING",
          [login, owner, salt, secret],
        );
        if (!inserted.rowCount) return false;
        if (guest) {
          const moved = await db.query(
            "UPDATE rooms SET owner_hash=$2 WHERE owner_hash=$1",
            [guest, owner],
          );
          if (!moved.rowCount) throw Error("Guest session expired");
        }
        return true;
      }),
    customize: (owner: string, name: string, face: number) =>
      transaction(async (db) => {
        const row = (
          await db.query<{ player: Player; revision: number }>(
            "SELECT player,revision FROM rooms WHERE owner_hash=$1 FOR UPDATE",
            [owner],
          )
        ).rows[0];
        if (!row) return false;
        const player = row.player ?? spawn;
        const equipment = gear(player);
        if (player.unit && player.name === name && equipment.look.face === face)
          return true;
        const unit =
          player.unit ??
          (await db.query("SELECT nextval('apartment_unit')::int AS unit"))
            .rows[0].unit;
        const next = {
          ...player,
          unit,
          name,
          gear: { ...equipment, look: { ...equipment.look, face } },
        };
        if (
          row.revision === 0 &&
          !player.name &&
          player.plan === 0 &&
          !player.decor
        )
          Object.assign(next, { plan: studio, decor: { 0: starterFinish } });
        await db.query(
          "UPDATE rooms SET player=$2,revision=revision+1 WHERE owner_hash=$1",
          [owner, next],
        );
        return true;
      }),
    async signIn(token: string, owner: string) {
      await pool.query("DELETE FROM logins WHERE expires<=now()");
      await pool.query(
        "INSERT INTO logins VALUES($1,$2,now()+interval '30 days')",
        [token, owner],
      );
    },
    signOut: (token: string) =>
      pool.query("DELETE FROM logins WHERE token=$1", [token]),
    async member(token: string) {
      return (
        await pool.query(
          "SELECT owner,login FROM logins JOIN accounts USING(owner) WHERE token=$1 AND expires>now()",
          [token],
        )
      ).rows[0];
    },
    async restoreLegacy(owner: string, oldKeys: string[]) {
      // If only an older secondary character exists, retain its full save.
      await transaction(async (db) => {
        await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [owner]);
        await db.query(
          `UPDATE rooms SET owner_hash=$1
           WHERE owner_hash=(SELECT owner_hash FROM rooms WHERE owner_hash=ANY($2)
             ORDER BY revision DESC,owner_hash LIMIT 1)
           AND NOT EXISTS(SELECT 1 FROM rooms WHERE owner_hash=$1)`,
          [owner, oldKeys],
        );
      });
    },
    async profiles(keys: string[]) {
      return (
        await pool.query<{ owner_hash: string; player: Player }>(
          "SELECT owner_hash,player FROM rooms WHERE owner_hash=ANY($1)",
          [keys],
        )
      ).rows;
    },
    ensure: (owner: string, slot: number) =>
      pool.query(
        "INSERT INTO rooms(owner_hash,light,player) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
        [
          owner,
          room.initialLight,
          {
            ...spawn,
            x: 0,
            z: 0,
            plan: studio,
            decor: { 0: starterFinish },
            life: lifeAt(undefined, Date.now()),
            gear: { ...gear(spawn), look: initialLook },
          },
        ],
      ),
    hasRoom: async (owner: string) =>
      (await pool.query("SELECT 1 FROM rooms WHERE owner_hash=$1", [owner]))
        .rowCount === 1,
    async read(owner: string): Promise<State | undefined> {
      return (
        await pool.query<State>(
          "SELECT revision, light,player FROM rooms WHERE owner_hash=$1",
          [owner],
        )
      ).rows[0];
    },
    allocate: (now = Date.now()) => transaction((db) => allocate(db, now)),
    review: (now = Date.now()) => transaction((db) => review(db, now)),
    async advance(now = Date.now()) {
      const changed: { owner: string; state: State }[] = [];
      const limit = 32;
      for (let i = 0; i < limit; i++) {
        const update = await transaction(async (db) => {
          const row = (
            await db.query<State & { owner: string }>(
              `SELECT owner_hash AS owner,revision,light,player FROM rooms WHERE LEAST((player#>>'{member,auto,next}')::bigint,(player#>>'{haul,end}')::bigint,(player#>>'{production,end}')::bigint,(player#>>'{repair,end}')::bigint) <= $1 ORDER BY LEAST((player#>>'{member,auto,next}')::bigint,(player#>>'{haul,end}')::bigint,(player#>>'{production,end}')::bigint,(player#>>'{repair,end}')::bigint) LIMIT 1 FOR UPDATE SKIP LOCKED`,
              [now],
            )
          ).rows[0];
          if (!row) return;
          const player =
            row.player?.repair && row.player.repair.end <= now
              ? await completeRepair(db, row.player, now)
              : row.player?.haul && row.player.haul.end <= now
                ? await arrive(db, row.player, now)
                : row.player?.production && row.player.production.end <= now
                  ? await finishBatch(db, row.player, now)
                  : await automatic(db, row, now);
          if (!player) return;
          remember(row.player!, player, now);
          const revision = row.revision + 1;
          await db.query(
            "UPDATE rooms SET revision=$2,player=$3 WHERE owner_hash=$1",
            [row.owner, revision, player],
          );
          return {
            owner: row.owner,
            state: { light: row.light, revision, player },
          };
        });
        if (!update) break;
        changed.push(update);
      }
      let processed = 0;
      for (; processed < limit; processed++)
        if (!(await transaction((db) => cityStep(db, now)))) break;
      return { changed, full: processed === limit || changed.length === limit };
    },
    apply: (owner: string, c: Command) =>
      transaction(async (db) => {
        const state = (
          await db.query<State>(
            "SELECT revision, light,player FROM rooms WHERE owner_hash=$1 FOR UPDATE",
            [owner],
          )
        ).rows[0];
        if (!state) throw Error("Session expired");
        // District reports are a response to census, never part of a save.
        if (state.player) {
          delete state.player.balance;
          delete state.player.vacantStudios;
          delete state.player.recommendation;
          delete state.player.citizens;
          delete state.player.retail;
        }
        // Recheck the commissioned height on departure, including after another owner has built up.
        if (c.type === "exit" && state.player?.lease) {
          const lease = state.player.lease;
          const result = await db.query(
            "SELECT floors FROM sites WHERE id=$1",
            [lease.site],
          );
          lease.floors = result.rows[0].floors;
        }
        // Reserve an address on approach so the doorway can stream the public landing.
        if (
          ((state.player?.haul && !state.player.haul.clone) ||
            (state.player?.production && !state.player.production.clone)) &&
          !(c.type === "freight" && c.action === "view")
        )
          return { state, event: null };
        if (
          state.player?.repair &&
          !state.player.repair.clone &&
          c.type !== "services"
        )
          return { state, event: null };
        if (
          state.player?.shift &&
          c.type !== "finishShift" &&
          c.type !== "release"
        )
          return { state, event: null };
        if (
          (c.type === "census" || c.type === "recommend") &&
          (!state.player?.unit ||
            state.revision !== c.revision ||
            state.player.until > Date.now())
        )
          return { state, event: null };
        if (c.type === "balance") {
          const p = state.player,
            now = Date.now();
          if (!p?.unit || p.until > now || state.revision !== c.revision)
            return { state, event: null };
          const road = roadNumber(p);
          await settleBlock(db, road, now);

          // A read-only report does not advance the room revision or persist a city snapshot.
          return {
            state: {
              ...state,
              player: { ...p, balance: await balanceReport(db, road, now) },
            },
            event: null,
          };
        }
        const census = c.type === "census" || c.type === "recommend";
        let recommendation;
        if (census) {
          const road = roadNumber(state.player!),
            now = Date.now();
          if (c.type === "recommend" && road !== c.road)
            return { state, event: null };
          await settleBlock(db, road, now);
          if (c.type === "recommend")
            recommendation = await recommend(db, road, c.room, now);
        }
        const first = c.type === "exit" && !state.player?.unit;
        const event =
          c.type === "release"
            ? await release(db, state, c, Date.now())
            : c.type === "services" || c.type === "repair"
              ? await services(db, state, c)
              : c.type === "freight"
                ? await freight(db, state, c)
                : census
                  ? {
                      type: "playerChanged" as const,
                      revision: state.revision + 1,
                      player: {
                        ...state.player!,
                        recommendation: recommendation?.outcome,
                        vacantStudios: await vacancies(
                          db,
                          roadNumber(state.player!),
                        ),
                        citizens: await report(db, roadNumber(state.player!)),
                        retail:
                          recommendation?.retail ??
                          (await retailReport(
                            db,
                            roadNumber(state.player!),
                            Date.now(),
                          )),
                      },
                    }
                  : c.type === "exchange" || c.type === "commute"
                    ? await exchange(db, state, c)
                    : c.type === "team"
                      ? await team(db, state, c)
                      : c.type === "kitchen"
                        ? await kitchen(db, state, c)
                        : c.type === "vacancies" ||
                            c.type === "startShift" ||
                            c.type === "finishShift"
                          ? await work(db, state, c)
                          : c.type === "buy" || c.type === "browse"
                            ? await trade(db, state, c)
                            : c.type === "plan"
                              ? null
                              : c.type === "estate"
                                ? await manage(db, state, c)
                                : decide(
                                    first && state.player
                                      ? {
                                          ...state,
                                          player: { ...state.player, unit: 1 },
                                        }
                                      : state,
                                    c,
                                  );
        if (
          event?.type === "playerChanged" &&
          (first || (!event.player.unit && atDoor(event.player)))
        ) {
          const unit = (
            await db.query("SELECT nextval('apartment_unit')::int AS unit")
          ).rows[0].unit;
          if (!first) event.player.unit = unit;
          else {
            const crossing = decide(
              { ...state, player: { ...state.player!, unit } },
              c,
            );
            if (crossing?.type !== "playerChanged")
              throw Error("Invalid crossing");
            event.player = crossing.player;
          }
        }
        if (!event) return { state, event };
        if (
          event.type === "playerChanged" &&
          state.player &&
          (c.type === "team" || c.type === "freight" || c.type === "repair")
        )
          remember(state.player, event.player, Date.now());
        if (event.type === "playerChanged" && c.type !== "freight")
          delete event.player.depot;
        if (
          event.type === "playerChanged" &&
          c.type !== "exchange" &&
          c.type !== "commute"
        )
          delete event.player.exchange;
        if (
          event.type === "playerChanged" &&
          ["walk", "travel", "visit", "inside"].includes(c.type)
        ) {
          delete event.player.quote;
          delete event.player.board;
          delete event.player.counter;
        }
        if (
          event.type === "playerChanged" &&
          ((c.type === "commute" && !!event.player.shift) ||
            c.type === "travel" ||
            c.type === "outside" ||
            c.type === "survey" ||
            c.type === "visit")
        ) {
          const p = event.player,
            end = roadNumber(p) * 2;
          await settleBlock(db, roadNumber(p), Date.now());
          p.street = (
            await db.query(
              "SELECT id,plan,floors,sections,ready<>0 AS building FROM sites WHERE id BETWEEN $1 AND $2 ORDER BY id",
              [end - 1, end],
            )
          ).rows;
          if (c.type === "outside" || (c.type === "visit" && !c.site))
            p.x = gate(p);
        }
        const next = {
          ...state,
          revision: event.revision,
          ...(event.type === "lightChanged"
            ? { light: event.on }
            : { player: event.player }),
        };
        await db.query(
          "UPDATE rooms SET light=$2,revision=$3,player=$4 WHERE owner_hash=$1",
          [
            owner,
            next.light,
            next.revision,
            census
              ? state.player
              : next.player?.services
                ? { ...next.player, services: undefined }
                : next.player,
          ],
        );
        return { state: next, event };
      }),
    close: () => pool.end(),
  };
}
