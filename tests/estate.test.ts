import { test, expect } from "vitest";
import { storage } from "../src/server/storage.js";
import { randomUUID } from "node:crypto";
import {
  designs,
  resolve,
  slot,
  upgrade,
  type Estate,
  type Site,
} from "../src/shared/estate.js";
import {
  joinPoint,
  doorPositions,
  doorstep,
  transit,
} from "../src/shared/building.js";
import { flat, route } from "../src/shared/flat.js";
import { presence } from "../src/server/neighbors.js";
import { spawn } from "../src/shared/layout.js";

test("four unequal units align on a single gallery with isolated entrances", () => {
  for (const k of [5, 6, 7]) {
    const s: Site = {
      plan: designs(k)[0],
      ready: 0,
      id: 7,
      mine: false,
      floors: 5,
      sections: 2,
      taken: [],
    };
    const occupants = [0, 1, 2, 3].map((door) => {
      const { lease, plan } = resolve(s, slot(1, 5, door))!;
      const shift = joinPoint(plan, 1, lease);
      expect(doorstep(plan).x - shift.x).toBe(doorPositions(plan)[door]);
      expect(flat(plan)).toHaveLength([1, 4, 6, 4][door]);
      for (const c of flat(plan))
        expect(route(plan, c, doorstep(plan)).length).toBeGreaterThan(0);
      return {
        ...spawn,
        unit: door + 1,
        lease,
        plan,
        hall: { floor: 5, x: 0, z: 0 },
      };
    });
    const group = presence(() => {});
    group.update("a", occupants[0]);
    expect(group.update("b", occupants[2])).toHaveLength(1);
    expect(
      group.update("c", {
        ...occupants[1],
        lease: { ...occupants[1].lease, section: 2 },
      }),
    ).toHaveLength(0);
    expect(
      transit({ ...occupants[0], z: -1 }, { type: "lift", floor: 6 }, 1),
    ).toBeUndefined();
    expect(upgrade(s, "raise")).toBeUndefined();
    expect(resolve(s, slot(1, 6, 0))).toBeUndefined();
  }
});
test("approved extensions retain all accessible entrances", () => {
  for (let k = 0; k < 5; k++)
    for (const plan of designs(k)) {
      for (const id of [plan, plan + 40000]) {
        const cells = flat(id);
        expect(cells.find((c) => c.id === 5)?.x).toBe(doorstep(id).x);
        for (const c of cells)
          expect(route(id, c, doorstep(id)).length).toBeGreaterThan(0);
      }
    }
});
const url = process.env.TEST_DATABASE_URL;
test.skipIf(!url)(
  "construction, owner rights and racing tenants",
  async () => {
    const db = storage(url!);
    try {
      await db.migrate();
      const [owner, a, b] = [randomUUID(), randomUUID(), randomUUID()];
      for (const id of [owner, a, b]) {
        await db.create(id);
        await db.customize(id, "Test", 0);
      }
      async function send(
        id: string,
        action: Estate["action"],
        site = 0,
        value = 0,
      ) {
        const state = (await db.read(id))!;
        return (
          await db.apply(id, {
            revision: state.revision,
            type: "estate",
            action,
            site,
            value,
          })
        ).event;
      }
      expect(
        (await db.apply(a, { type: "plan", revision: 1, plan: 0, index: 0 }))
          .event,
      ).toBeNull();
      expect(await send(owner, "build", 0, designs(0)[0] + 40000)).toBeNull();
      await send(owner, "build", 0, designs(6)[0]);
      const site = (await db.read(owner))!.player!.site!.id;
      expect(await send(a, "move", site, 1101)).toBeNull();
      expect(await send(owner, "finish", site)).toBeNull();
      await new Promise((r) => setTimeout(r, 4050));
      expect(await send(a, "finish", site)).toBeNull();
      expect(await send(owner, "finish", site)).toBeTruthy();
      expect(await send(a, "raise", site)).toBeNull();
      expect(await send(owner, "raise", site)).toBeTruthy();
      expect(await send(owner, "annex", site)).toBeTruthy();
      const race = await Promise.all(
        [a, b].map((id) => send(id, "move", site, 2503)),
      );
      expect(race.filter(Boolean)).toHaveLength(1);
      const loser = race[0] ? b : a;
      expect(await send(loser, "move", site, 2501)).toBeTruthy();
      expect((await db.read(loser))!.player!.lease).toMatchObject({
        section: 2,
        floor: 5,
        door: 0,
      });
    } finally {
      await db.close();
    }
  },
  20000,
);
test.skipIf(!url)(
  "private upper storey is restored after leaving the home and changing sites",
  async () => {
    const db = storage(url!),
      owner = randomUUID();
    try {
      await db.migrate();
      await db.create(owner);
      await db.customize(owner, "Alice", 0);
      async function send(action: Estate["action"], site = 0, value = 0) {
        const p = (await db.read(owner))!;
        const result = await db.apply(owner, {
          revision: p.revision,
          type: "estate",
          action,
          site,
          value,
        });
        expect(result.event).toBeTruthy();
        return result.state.player!;
      }
      const a = (await send("build", 0, designs(0)[0])).site!.id;
      const b = (await send("build", 0, designs(1)[0])).site!.id;
      await new Promise((r) => setTimeout(r, 4100));
      for (const id of [a, b]) {
        await send("finish", id);
        await send("raise", id);
      }
      await send("move", a, 1101);
      await send("stairs", a);
      const state = (await db.read(owner))!;
      expect(
        (
          await db.apply(owner, {
            revision: state.revision,
            type: "furnish",
            room: 0,
            finish: { paint: 3, items: [] },
          })
        ).event,
      ).toBeTruthy();
      expect((await send("stairs", a)).decor?.[0]?.paint).not.toBe(3);
      await send("move", b, 1101);
      expect((await send("stairs", b)).decor?.[0]?.paint).toBe(0);
      await send("stairs", b);
      await send("move", a, 1101);
      expect((await send("stairs", a)).decor?.[0]?.paint).toBe(3);
    } finally {
      await db.close();
    }
  },
  20000,
);
