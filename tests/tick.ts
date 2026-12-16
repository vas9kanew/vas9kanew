import type { storage } from "../src/server/storage.js";

// A test database can contain earlier due events from another district.
// Like the server, keep processing full batches at the same fixed time.
export async function concurrentTick(db: ReturnType<typeof storage>, now: number) {
  for (let batch = 0; batch < 50; batch++) {
    const results = await Promise.all([db.advance(now), db.advance(now)]);
    if (results.every((r) => !r.full)) return;
  }
  throw Error("City event queue did not drain");
}
