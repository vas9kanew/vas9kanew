import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  flat,
  floors,
  defaultFloor,
  catalogue,
  original,
  paints,
  type Decor,
} from "../shared/flat.js";
import { landscape } from "./art.js";
export function apartment(plan: number, decor?: Decor) {
  const root = new T.Group(),
    cells = flat(plan);
  const wood = 0xae653a,
    honey = 0xe8ac67,
    dark = 0x543832,
    white = 0xffefd6,
    green = 0x35837c,
    red = 0xc96036,
    gold = 0xffbb37,
    blue = 0x40768a;
  const mats = new Map<number, T.MeshStandardMaterial>();
  const doors: { g: T.Group; x: number; z: number }[] = [];
  const inside: T.Group[] = [];
  const outside: { g: T.Group; x: number; z: number }[] = [];
  const windowMap = landscape();
  const lamp = new T.PointLight(0xffac47, 6, 5);
  const shade = new T.Mesh(
    new T.CylinderGeometry(0.22, 0.36, 0.49, 24),
    new T.MeshStandardMaterial({ color: 0xffce70 }),
  );
  root.add(lamp, shade);
  function batch(g: T.Group) {
    const sets = new Map<T.Material, T.BufferGeometry[]>();
    g.updateMatrix();
    for (const child of [...g.children]) {
      if (!(child instanceof T.Mesh) || child.material.map) continue;
      child.updateMatrix();
      const geom = child.geometry.index
        ? child.geometry.toNonIndexed()
        : child.geometry;
      geom.applyMatrix4(child.matrix);
      if (!sets.has(child.material)) sets.set(child.material, []);
      sets.get(child.material)!.push(geom);
      g.remove(child);
    }
    for (const [m, parts] of sets) {
      const o = new T.Mesh(mergeGeometries(parts), m);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
    }
  }
  const furniture = new T.Group();
  root.add(furniture);
  let group = furniture,
    X = 0,
    Z = 0;
  function shape(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    r = 0,
  ) {
    if (!mats.has(c)) mats.set(c, new T.MeshStandardMaterial({ color: c }));
    const o = new T.Mesh(
      r < 0
        ? new T.SphereGeometry(1, 12, 8)
        : r
          ? new RoundedBoxGeometry(w, h, d, 1, r)
          : new T.BoxGeometry(w, h, d),
      mats.get(c),
    );
    if (r < 0) o.scale.set(w, h, d);
    o.position.set(X + x, y, Z + z);
    group.add(o);
    return o;
  }
  for (const cell of cells) {
    const { x, z, id } = cell;
    X = x;
    Z = z;
    group = furniture;
    const accent = [green, red, blue, gold, 0x65acb8, 0x966445][id];
    shape(0, -0.21, 0, 6, 0.36, 6, dark);
    const floor = decor?.[id]?.floor ?? defaultFloor(id);
    const palette = floors[floor];
    if (floor < 4) {
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 4; j++) {
          const lo = Math.max(-3, -3 + j * 2 - (i % 3) * 0.65),
            hi = Math.min(3, -1 + j * 2 - (i % 3) * 0.65);
          if (hi > lo)
            shape(
              i * 0.5 - 2.75,
              -0.04,
              (lo + hi) / 2,
              0.493,
              0.08,
              hi - lo - 0.009,
              palette[2 + ((i * 3 + j) % 4)] as number,
            );
        }
    } else
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 8; j++)
          shape(
            i * 0.75 - 2.625,
            -0.04,
            j * 0.75 - 2.625,
            0.738,
            0.08,
            0.738,
            palette[2 + ((i + j) % 2)] as number,
          );
    shape(2.35, 0.26, -1.02, 0.52, 0.52, 0.52, red, 0.09);
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4;
      shape(
        2.35 + Math.sin(a) * 0.19,
        0.78 + i * 0.038,
        -1.02 + Math.cos(a) * 0.19,
        0.14,
        0.43,
        0.11,
        [green, 0x78a845, 0x457540][i % 3],
        -1,
      ).rotation.z = Math.sin(a) * 0.69;
    }
    const finish = decor?.[id] ?? original(id);
    const paint = Number.parseInt(paints[finish.paint].slice(1), 16);
    for (const [kind, u, v, turn] of finish.items) {
      const [w, d] = catalogue.get(kind)!;
      const first = group.children.length;
      X = x + u;
      Z = z + v;
      const box = shape;
      if (kind === "bed") {
        box(0, 0.35, 0, w, 0.54, d, wood, 0.08);
        box(0, 0.71, 0, w, 0.36, d, white, 0.16);
        box(0, 0.88, -1.14, w, 1.22, 0.14, wood, 0.07);
        for (const s of [-1, 1])
          box(0.42 * s, 1, -0.81, 0.78, 0.26, 0.54, white, 0.13);
        box(0, 0.88, 0.36, w + 0.08, 0.31, 1.72, green, 0.14);
        box(0, 1.04, 0.85, w + 0.1, 0.1, 0.54, gold, 0.05);
      } else if (kind === "lamp") {
        box(0, 0.42, 0, w, 0.84, d, honey, 0.05);
        box(0, 1.08, 0, 0.21, 0.56, 0.21, green, 0.09);
        shade.position.set(X, 1.53, Z);
        lamp.position.set(X, 1.6, Z + 0.15);
      } else if (kind === "sofa" || kind === "bench" || kind === "seat") {
        box(0, 0.32, 0, w, 0.54, d, wood, 0.08);
        box(0, 0.61, 0, w, 0.24, d, accent, 0.11);
        box(0, 0.9, -d * 0.41, w, 0.81, 0.21, accent, 0.1);
        if (kind === "sofa")
          for (const s of [-1, 1]) {
            box(s * 0.99, 0.74, 0, 0.23, 0.45, d, green, 0.1);
            box(
              s * 0.59,
              0.96,
              -0.11,
              0.51,
              0.5,
              0.22,
              s > 0 ? gold : white,
              0.1,
            ).rotation.z = s * 0.19;
          }
      } else if (kind === "tub" || kind === "sink" || kind === "wc") {
        const h = kind === "sink" ? 0.89 : 0.56;
        box(0, h / 2, 0, w, h, d, white, 0.18);
        box(
          0,
          h,
          0,
          w - 0.23,
          0.035,
          d - 0.26,
          kind === "wc" ? 0xb3b8bd : 0x64c9d5,
          0.017,
        );
        box(
          0,
          h + 0.18,
          d * 0.39,
          0.16,
          0.36,
          0.13,
          kind === "wc" ? white : honey,
          0.04,
        );
        if (kind === "wc") box(0, 0.69, -0.43, 0.73, 0.83, 0.24, white, 0.08);
      } else if (kind === "desk" || kind === "coffee" || kind === "table") {
        const h = kind === "coffee" ? 0.48 : 0.88;
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            box(a * w * 0.39, h / 2, b * d * 0.35, 0.09, h, 0.09, wood);
        box(0, h, 0, w, 0.12, d, honey, 0.05);
        box(0, h + 0.1, 0, 0.53, 0.06, 0.36, white, 0.024);
        if (kind === "desk") {
          box(0, h + 0.48, -0.24, 0.91, 0.65, 0.08, dark);
          box(0, h + 0.48, -0.19, 0.82, 0.52, 0.02, blue);
        }
        if (kind === "table")
          for (let i = 0; i < 4; i++)
            box(
              i * 0.09 - 0.13,
              h + 0.2,
              0,
              0.109,
              0.108,
              0.11,
              i % 2 ? red : gold,
              -1,
            );
      } else {
        const h = kind === "fridge" ? 1.96 : kind === "books" ? 1.55 : 0.86;
        box(0, h / 2, 0, w, h, d, kind === "fridge" ? white : wood, 0.05);
        for (const side of [-1, 1])
          for (let i = 0; i < 3; i++) {
            const y = ((i + 0.5) * h) / 3;
            box(
              0,
              y,
              (side * d) / 2,
              w - 0.06,
              h / 3 - 0.04,
              0.05,
              kind === "books" ? dark : kind === "fridge" ? white : honey,
              0.02,
            );
            if (kind === "books")
              for (let j = 0; j < 11; j++)
                box(
                  j * 0.151 - 0.75,
                  y - 0.04,
                  side * (d / 2 + 0.05),
                  0.13,
                  0.32,
                  0.12,
                  [red, green, honey, white, blue][(i + j) % 5],
                );
            else box(0, y, side * (d / 2 + 0.05), 0.24, 0.053, 0.05, dark);
          }
        if (kind === "tv") {
          box(0, 1.49, 0, 1.72, 1.05, 0.095, 0x282735, 0.04);
          box(0, 1.49, -0.055, 1.61, 0.94, 0.02, 0x34435a);
        }
        if (kind === "counter") {
          box(0, 0.91, 0, w, 0.1, d, white);
          box(-0.48, 0.97, 0, 0.79, 0.035, 0.63, dark);
          for (const a of [-0.67, -0.29])
            for (const b of [-0.16, 0.16])
              box(a, 1, b, 0.14, 0.016, 0.14, 0x999999, -1);
        }
      }
      if (turn) {
        const spin = new T.Quaternion().setFromAxisAngle(
          new T.Vector3(0, 1, 0),
          (-turn * Math.PI) / 2,
        );
        const center = new T.Vector3(X, 0, Z);
        for (const m of group.children.slice(first)) {
          m.position.sub(center).applyQuaternion(spin).add(center);
          m.quaternion.premultiply(spin);
        }
      }
    }
    for (const [nx, nz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const shared = cells.some(
        (c) => c.x === x + 6 * nx && c.z === z + 6 * nz,
      );
      if (shared && nx + nz < 0) continue;
      X = Z = 0;
      group = new T.Group();
      group.position.set(x + nx * 3, 0, z + nz * 3);
      group.rotation.y = Math.atan2(-nx, -nz);
      root.add(group);
      const wall = shared ? 1.08 : 2.84;
      for (const s of [-1, 1]) {
        shape(s * 1.91, wall / 2, 0, 2.18, wall, 0.14, paint);
        shape(s * 1.91, 0.4, 0, 2.18, 0.8, 0.17, finish.paint ? paint : accent);
        if (shared) {
          const other = cells.find(
            (c) => c.x === x + 6 * nx && c.z === z + 6 * nz,
          )!;
          const tone = decor?.[other.id]?.paint ?? 0;
          const back = tone
            ? parseInt(paints[tone].slice(1), 16)
            : [green, red, blue, gold, 0x65acb8, 0x966445][other.id];
          shape(s * 1.91, wall / 2, -0.089, 2.18, wall, 0.009, back);
        }
        for (const y of [0.07, 0.81, wall])
          shape(s * 1.91, y, 0, 2.19, 0.083, 0.22, wood);
        shape(s * 0.82, wall / 2, 0, 0.13, wall + 0.11, 0.23, honey);
      }
      if (!shared) {
        outside.push({ g: group, x: nx, z: nz });
        shape(0, 0.49, 0, 1.62, 0.98, 0.14, finish.paint ? paint : accent);
        shape(0, 2.65, 0, 1.62, 0.38, 0.16, paint);
        const pane = new T.Mesh(
          new T.PlaneGeometry(1.64, 1.52),
          new T.MeshBasicMaterial({ map: windowMap }),
        );
        pane.position.y = 1.71;
        group.add(pane);
        for (const y of [0.98, 2.47, 2.84])
          shape(0, y, 0, 1.7, 0.09, 0.24, honey);
        shape(0, 1.72, 0.05, 0.064, 1.49, 0.08, honey);
      } else shape(0, 0.032, 0, 1.61, 0.05, 0.25, honey);
      batch(group);
      if (shared) {
        const frame = group;
        const other = cells.find(
          (c) => c.x === x + 6 * nx && c.z === z + 6 * nz,
        )!;
        const back = parseInt(
          paints[decor?.[other.id]?.paint ?? 0].slice(1),
          16,
        );
        group = new T.Group();
        frame.add(group);
        inside.push(group);
        for (const side of [-1, 1]) {
          shape(side * 1.91, 1.96, 0, 2.18, 1.76, 0.14, paint);
          shape(side * 1.91, 1.96, -0.075, 2.18, 1.76, 0.012, back);
          shape(side * 0.82, 1.7, 0, 0.13, 1.22, 0.23, honey);
        }
        shape(0, 2.58, 0, 1.65, 0.52, 0.14, paint);
        shape(0, 2.58, -0.075, 1.65, 0.52, 0.012, back);
        shape(0, 2.31, 0, 1.79, 0.1, 0.23, honey);
        shape(0, 2.84, 0, 6, 0.083, 0.22, wood);
        batch(group);
        const upper = group;

        group = new T.Group();
        frame.add(group);
        shape(0, 0.51, 0, 1.54, 0.96, 0.084, honey);
        shape(0, 0.49, 0, 1.31, 0.69, 0.093, wood);
        shape(-0.49, 0.64, 0, 0.11, 0.11, 0.19, gold, -1);
        const panel = new T.Group();
        group.add(panel);
        const door = group;
        group = panel;
        shape(0, 1.64, 0, 1.54, 1.28, 0.084, honey);
        shape(0, 1.65, 0, 1.31, 1.04, 0.093, wood);
        upper.userData.panel = panel;
        group = door;
        doors.push({ g: group, x: frame.position.x, z: frame.position.z });
      }
    }
  }
  batch(furniture);
  return {
    root,
    shade,
    cells,
    slide(x: number, z: number) {
      for (const d of doors)
        d.g.position.x =
          1.59 *
          T.MathUtils.clamp((2.22 - Math.hypot(d.x - x, d.z - z)) / 1.25, 0, 1);
    },
    cut(camera: T.Camera, targets: T.Vector3[]) {
      for (const upper of inside) {
        const frame = upper.parent!;
        const inverse = frame.quaternion.clone().invert();
        const eye = camera.position
          .clone()
          .sub(frame.position)
          .applyQuaternion(inverse);
        const blocks = targets.some((point) => {
          const goal = point
            .clone()
            .sub(frame.position)
            .applyQuaternion(inverse);
          const t = eye.z / (eye.z - goal.z);
          return (
            t > 0 &&
            t <= 1 &&
            Math.abs(eye.x + (goal.x - eye.x) * t) < 3.2 &&
            eye.y + (goal.y - eye.y) * t < 2.97
          );
        });
        upper.visible = upper.userData.panel.visible = !blocks;
      }

      for (const o of outside)
        o.g.visible =
          (camera.position.x - o.g.position.x) * o.x +
            (camera.position.z - o.g.position.z) * o.z <
          0;
    },
    light(on: boolean) {
      lamp.visible = on;
      shade.material.emissive.setHex(on ? 0xffbd66 : 0);
    },
    dispose() {
      root.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
      windowMap.dispose();
      root.removeFromParent();
    },
  };
}
