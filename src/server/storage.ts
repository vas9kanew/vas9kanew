import { lifeAt } from "../shared/life.js";
import { Pool } from "pg";
import { room, decide, type State, type Command } from "../shared/world.js";

const migrations = [
  `CREATE TABLE rooms (
 owner_hash text PRIMARY KEY, light boolean NOT NULL,
 revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0)
 )`,
  "ALTER TABLE rooms ADD COLUMN player jsonb",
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
            plan: 0,
            life: lifeAt(undefined, Date.now()),
          },
        ],
      ),
    async read(owner: string): Promise<State | undefined> {
      return (
        await pool.query<State>(
          "SELECT revision, light,player FROM rooms WHERE owner_hash=$1",
          [owner],
        )
      ).rows[0];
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
        const event = decide(state, c);
        if (!event) return { state, event };
        const next = {
          ...state,
          revision: event.revision,
          ...(event.type === "lightChanged"
            ? { light: event.on }
            : { player: event.player }),
        };
        await db.query(
          "UPDATE rooms SET light=$2,revision=$3,player=$4 WHERE owner_hash=$1",
          [owner, next.light, next.revision, next.player],
        );
        return { state: next, event };
      }),
    close: () => pool.end(),
  };
}
