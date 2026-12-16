import { doorstep } from "../shared/building.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  studio,
  partitions,
  flat,
  north,
  floors,
  defaultFloor,
  catalogue,
  original,
  paints,
  type Decor,
} from "../shared/flat.js";
import { city } from "./city.js";
export function apartment(
  plan: number,
  decor?: Decor,
  doorView?: HTMLCanvasElement | null,
) {
  const root = new T.Group(),
    cells = flat(plan),
    entrance = doorstep(plan);
  const wood = 0xae653a,
    honey = 0xe8ac67,
    dark = 0x543832,
    white = 0xffefd6,
    green = 0x35837c,
    red = 0xc96036,
    gold = 0xffbb37,
    blue = 0x40768a;
  const mats = new Map<number, T.MeshStandardMaterial>();
  let leaf: T.Group | undefined, portal: T.CanvasTexture | undefined;
  const doors: { g: T.Group; x: number; z: number }[] = [];
  const bathroom = new T.Group(),
    panel = new T.Group();
  if (plan === studio) {
    const warmFill = new T.DirectionalLight(0xffe2c5, 0.64);
    warmFill.position.set(-1, 4, 5);
    root.add(warmFill, bathroom);
    bathroom.add(panel);
  }
  const inside: T.Group[] = [];
  const outside: { g: T.Group; x: number; z: number }[] = [];
  const village = new T.Group();
  root.add(village);
  let backdrop: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | undefined;
  if (plan === studio) {
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = 512;
    const ctx = sheet.getContext("2d")!;
    const tint = ctx.createRadialGradient(248, 230, 20, 256, 256, 235);
    tint.addColorStop(0, "#acc3ad");
    tint.addColorStop(0.42, "#658b80");
    tint.addColorStop(1, "#254349");
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, 512, 512);
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.shadowColor = "#091e20";
    ctx.fillStyle = "#243936";
    ctx.fillRect(203, 203, 106, 106);
    const texture = new T.CanvasTexture(sheet);
    texture.colorSpace = T.SRGBColorSpace;
    texture.repeat.set(8, 8);
    texture.offset.set(-3.5, -3.5);
    backdrop = new T.Mesh(
      new T.PlaneGeometry(240, 240),
      new T.MeshBasicMaterial({
        map: texture,
        fog: false,
        transparent: true,
        depthWrite: false,
      }),
    );
    backdrop.rotation.x = -Math.PI / 2;
    backdrop.position.y = -0.53;
    root.add(backdrop);
  }
  const skyline = city(
    village,
    Math.max(...cells.map((c) => c.x)) / 2,
    Math.max(...cells.map((c) => c.z)) / 2,
  );
  const effects = new Map<
    string,
    { g: T.Group; shade?: T.Mesh<any, T.MeshStandardMaterial> }
  >();
  const bulbs = Array.from(
    { length: 3 },
    () => new T.PointLight(0xffac47, 6, 5),
  );
  root.add(...bulbs);
  const lamps = new Map<
    T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>,
    { from: number; to: number; start: number; level: number }
  >();
  let lampX = 0,
    lampZ = 0;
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
    // Clip every extra plank or tile to the same facade line used for navigation.
    if (cell.left || cell.right) {
      function strip(
        lo: number,
        hi: number,
        front: number,
        back: number,
        y: number,
        h: number,
        color: number,
      ) {
        const slope = (cell.left - cell.right) / 6;
        if (slope > 0) hi = Math.min(hi, (front - north(cell, 0)) / slope);
        if (slope < 0) lo = Math.max(lo, (front - north(cell, 0)) / slope);
        if (hi <= lo + 0.001) return;
        const mesh = shape(0, y, 0, 1, h, 1, color);
        const v = mesh.geometry.attributes.position;
        for (let i = 0; i < v.count; i++) {
          const a = v.getX(i) < 0 ? lo : hi;
          v.setX(i, a);
          v.setZ(i, v.getZ(i) > 0 ? front : Math.max(back, north(cell, a)));
        }
        mesh.geometry.computeVertexNormals();
      }
      strip(-3, 3, -3, -10, -0.21, 0.36, dark);
      const step = floor < 4 ? 0.5 : 0.75,
        depth = floor < 4 ? 2 : 0.75;
      for (let i = 0; i < 6 / step; i++)
        for (let j = 0; j * depth < Math.max(cell.left, cell.right); j++) {
          strip(
            -3 + i * step + 0.004,
            -3 + (i + 1) * step - 0.004,
            -3 - j * depth - 0.004,
            -3 - (j + 1) * depth + 0.004,
            -0.04,
            0.08,
            palette[2 + ((i + j) % (palette.length - 2))] as number,
          );
        }
    }
    const finish = decor?.[id] ?? original(id);
    const paint = Number.parseInt(paints[finish.paint].slice(1), 16);
    for (const [index, [kind, u, v, turn]] of finish.items.entries()) {
      const key = id + ":" + index;
      const effect = new T.Group();
      effect.position.set(x + u, 0, z + v);
      effect.rotation.y = (-turn * Math.PI) / 2;
      root.add(effect);
      effects.set(key, { g: effect });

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
        if (plan === studio) {
          for (const z of [0.68, 0.74, 1.0])
            box(0, 1.092, z, w + 0.02, 0.012, 0.023, white);
          box(0, 1.09, -0.5, 0.56, 0.27, 0.39, red, 0.11);
        }
      } else if (kind === "lamp") {
        box(0, 0.42, 0, w, 0.84, d, honey, 0.05);
        box(0, 1.08, 0, 0.21, 0.56, 0.21, green, 0.09);
        const shade = new T.Mesh(
          new T.CylinderGeometry(0.22, 0.36, 0.49, 24),
          new T.MeshStandardMaterial({ color: 0xffce70 }),
        );
        shade.position.set(X, 1.53, Z);
        shade.material.emissive.setHex(0xffbd66);
        root.add(shade);
        effects.set(key, { g: effect, shade });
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
        if (kind === "chest") {
          box(0, 1.525, -0.22, 1.19, 1.39, 0.095, wood, 0.045);
          box(0, 1.525, -0.16, 1.06, 1.25, 0.035, 0x98ced7, 0.025);
          for (const u of [0.19, 0.31])
            box(u, 1.75, -0.134, 0.045, 0.52, 0.015, 0xe9fbf7).rotation.z =
              -0.39;
        }
        if (kind === "tv") {
          box(0, 1.49, 0, 1.72, 1.05, 0.095, 0x282735, 0.04);
          box(0, 1.49, -0.055, 1.61, 0.94, 0.02, 0x34435a);
        }
        if (plan === studio && kind === "fridge") {
          box(
            -0.18,
            1.44,
            0.52,
            0.35,
            0.42,
            0.018,
            0xfff4bf,
            0.015,
          ).rotation.z = 0.16;
          for (let j = 0; j < 3; j++)
            box(
              -0.18,
              1.49 - j * 0.08,
              0.535,
              0.21 - j * 0.035,
              0.012,
              0.01,
              wood,
            );
          box(-0.19, 1.61, 0.56, 0.055, 0.055, 0.03, red, -1);
          box(0.27, 1.16, 0.54, 0.07, 0.07, 0.03, green, -1);
        }
        if (kind === "counter") {
          if (plan === studio) {
            box(0.49, 0.99, 0.06, 0.73, 0.06, 0.52, honey, 0.025);
            for (let j = 0; j < 3; j++)
              box(
                0.3 + j * 0.18,
                1.09,
                0.06 + (j % 2) * 0.12,
                0.1,
                0.096,
                0.1,
                [red, gold, green][j],
                -1,
              );
          }
          box(0, 0.91, 0, w, 0.1, d, white);
          box(-0.48, 0.97, 0, 0.79, 0.035, 0.63, dark);
          for (const a of [-0.67, -0.29])
            for (const b of [-0.16, 0.16])
              box(a, 1, b, 0.14, 0.016, 0.14, 0x999999, -1);
        }
      }
      group = effect;
      X = Z = 0;
      const mug = (a: number, b: number, c: number) =>
        box(a, b, c, 0.17, 0.21, 0.17, white, 0.05);
      switch (kind) {
        case "sofa":
        case "seat":
        case "bench":
          box(0, 1, 0, 0.52, 0.52, 0.25, kind === "bench" ? wood : gold, 0.1);
          if (kind === "bench") box(0, 1.29, 0, 0.18, 0.1, 0.06, dark);
          break;
        case "bed":
          box(0, 1.12, 0.39, 1.79, 0.11, 1.6, gold, 0.05);
          break;
        case "desk":
        case "tv": {
          const tv = kind === "tv";
          box(
            0,
            tv ? 1.49 : 1.36,
            tv ? -0.07 : -0.18,
            tv ? 1.6 : 0.82,
            tv ? 0.93 : 0.52,
            tv ? 0.26 : 0.15,
            0x88edff,
            0.04,
          );
          break;
        }
        case "coffee":
          mug(0.42, 0.65, 0);
          mug(-0.42, 0.65, 0);
          break;
        case "table":
          for (const side of [-1, 1]) {
            box(side * 0.49, 0.97, 0, 0.23, 0.035, 0.23, white, -1);
            mug(side * 0.52, 1.05, 0.43);
          }
          break;
        case "sink":
          box(0, 1.16, 0.18, 0.055, 0.49, 0.055, 0x55bcf9);
          box(0, 1.39, 0.26, 0.067, 0.065, 0.24, honey);
          box(0, 1.25, 0.36, 0.07, 0.29, 0.07, honey);
          break;
        case "tub":
          for (let i = 0; i < 21; i++)
            box(
              ((i % 3) - 1) * 0.31,
              0.61,
              Math.floor(i / 3) * 0.26 - 0.78,
              0.22,
              0.13,
              0.2,
              white,
              -1,
            );
          break;
        case "wc":
          box(0, 0.62, 0, 0.69, 0.08, 0.82, white, 0.04);
          break;
        case "counter":
          for (const a of [-0.67, -0.29])
            for (const b of [-0.16, 0.16])
              box(a, 1.03, b, 0.14, 0.023, 0.14, 0xff4515, -1);
          break;
        case "books":
          box(0, 1.63, 0, 0.51, 0.07, 0.36, red);
          box(0, 1.68, 0, 0.49, 0.05, 0.34, white);
          break;
        case "fridge":
          for (const side of [-1, 1]) {
            box(0, 1, side * 0.55, 0.93, 1.85, 0.05, 0x53757b);
            for (const level of [0.35, 0.86, 1.4]) {
              box(0, level, side * 0.59, 0.92, 0.05, 0.13, white);
              for (let k = -1; k <= 1; k++)
                box(
                  k * 0.25,
                  level + 0.15,
                  side * 0.6,
                  0.16,
                  0.23,
                  0.13,
                  [red, gold, green][k + 1],
                  0.03,
                );
            }
          }
          break;
        default:
          box(0, 0.74, d * 0.5 + 0.18, w - 0.05, 0.24, 0.46, honey, 0.025);
          box(0, 0.74, d * 0.5 + 0.43, 0.24, 0.06, 0.05, dark);
      }
      group = furniture;
      X = x + u;
      Z = z + v;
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
    if (plan === studio) {
      X = Z = 0;
      group = furniture;
      shape(0, -0.28, 0, 6.24, 0.32, 6.24, wood, 0.085);
      shape(0, -0.46, 0, 6.13, 0.11, 6.13, dark, 0.045);
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 5; j++)
          shape(
            1.02 + i * 0.44,
            0.006,
            0.795 + j * 0.49,
            0.433,
            0.018,
            0.483,
            (i + j) % 2 ? 0xb4d7c7 : 0xe9f0d8,
          );
      for (const [i, run] of partitions.entries()) {
        const { x, z, w, d } = run;
        const h = i === 3 ? 0.75 : 1.02;
        shape(x, h / 2, z, w, h, d, i === 3 ? wood : 0x75aaa5);
        shape(x, h, z, w + 0.04, 0.068, d + 0.04, honey);
        if (i === 3) {
          for (let n = 0; n < 7; n++)
            shape(-2.91 + n * 0.16, 1.65, z, 0.06, 1.87, 0.09, honey, 0.018);
          shape(-2.44, 2.6, z, 1.08, 0.09, 0.12, wood);
        } else {
          group = bathroom;
          shape(x, 1.91, z, w, 1.72, d, 0xe6eedc);
          shape(x, 2.8, z, w + 0.04, 0.09, d + 0.05, wood);
          group = furniture;
        }
      }
      group = bathroom;
      shape(0.8, 2.49, 1.525, 0.14, 0.55, 1.2, 0xe6eedc);
      for (const z of [0.95, 2.1]) shape(0.8, 1.12, z, 0.15, 2.24, 0.09, honey);
      group = panel;
      shape(0.8, 1.1, 1.525, 0.07, 2.2, 1.13, 0x40837d, 0.03);
      shape(0.8, 1.46, 1.525, 0.08, 0.83, 0.73, 0xcde6d6, 0.025);
      shape(0.74, 0.99, 1.94, 0.1, 0.15, 0.06, gold);
      batch(panel);
      batch(bathroom);
      group = furniture;
      for (const [x, z] of [
        [-0.16, 2.85],
        [0.16, 2.85],
      ])
        shape(x, 0.04, z, 0.23, 0.09, 0.31, red, 0.04);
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
      const extra = nx < 0 ? cell.left : nx > 0 ? cell.right : 0;
      const delta = nz === -1 ? cell.left - cell.right : 0;
      group.position.set(
        x + nx * 3,
        0,
        z + nz * 3 - (nz === -1 ? (cell.left + cell.right) / 2 : 0),
      );
      group.rotation.y = Math.atan2(-nx, -nz) - Math.atan2(delta, 6);
      root.add(group);
      if (extra) {
        const extension = new T.Group();
        group.add(extension);
        extension.position.x = -nx * (3 + extra / 2);
        const main = group;
        group = extension;
        shape(0, 0.54, 0, extra, 1.08, 0.14, paint);
        shape(0, 0.4, 0, extra, 0.8, 0.17, finish.paint ? paint : accent);
        for (const y of [0.07, 0.81]) shape(0, y, 0, extra, 0.083, 0.22, wood);
        batch(group);
        group = new T.Group();
        extension.add(group);
        shape(0, 1.96, 0, extra, 1.76, 0.14, paint);
        shape(0, 2.84, 0, extra + 0.04, 0.083, 0.22, wood);
        if (shared) {
          const other = cells.find((c) => c.x === x + 6 * nx && c.z === z)!;
          shape(
            0,
            1.42,
            -0.09,
            extra,
            2.84,
            0.01,
            parseInt(paints[decor?.[other.id]?.paint ?? 0].slice(1), 16),
          );
        }
        batch(group);
        main.userData.extra = group;
        group = main;
      }
      const wing = Math.hypot(6, delta) / 2 - 0.82;
      const wall = shared ? 1.08 : 2.84;
      for (const s of [-1, 1]) {
        shape(s * (0.82 + wing / 2), wall / 2, 0, wing, wall, 0.14, paint);
        shape(
          s * (0.82 + wing / 2),
          0.4,
          0,
          wing,
          0.8,
          0.17,
          finish.paint ? paint : accent,
        );
        if (shared) {
          const other = cells.find(
            (c) => c.x === x + 6 * nx && c.z === z + 6 * nz,
          )!;
          const tone = decor?.[other.id]?.paint ?? 0;
          const back = tone
            ? parseInt(paints[tone].slice(1), 16)
            : [green, red, blue, gold, 0x65acb8, 0x966445][other.id];
          shape(
            s * (0.82 + wing / 2),
            wall / 2,
            -0.089,
            wing,
            wall,
            0.009,
            back,
          );
        }
        for (const y of [0.07, 0.81, wall])
          shape(s * (0.82 + wing / 2), y, 0, wing + 0.02, 0.083, 0.22, wood);
        shape(s * 0.82, wall / 2, 0, 0.13, wall + 0.11, 0.23, honey);
      }
      if (!shared) {
        outside.push({ g: group, x: delta / 6 || nx, z: nz });
        if (nz === 1 && x === entrance.x && z + 2.5 === entrance.z) {
          shape(0, 1.42, 0, 1.64, 2.84, 0.16, paint);
          batch(group);
          if (doorView) {
            portal = new T.CanvasTexture(doorView);
            portal.colorSpace = T.SRGBColorSpace;
            portal.repeat.x = 0.27;
            portal.offset.x = 0.365;
            const window = new T.Mesh(
              new T.PlaneGeometry(1.35, 2.28),
              new T.MeshBasicMaterial({ map: portal }),
            );
            window.position.set(0, 1.15, 0.09);
            group.add(window);
          }
          leaf = new T.Group();
          group.add(leaf);
          group = leaf;
          leaf.position.z = 0.07;
          shape(0, 1.15, 0.1, 1.36, 2.3, 0.1, green, 0.04);
          for (const y of [0.59, 1.66])
            shape(0, y, 0.17, 1.1, 0.91, 0.055, 0x286860, 0.035);
          shape(0.49, 1.07, 0.22, 0.15, 0.13, 0.13, gold, 0.04);
          shape(0, 1.82, 0.22, 0.43, 0.18, 0.05, honey, 0.03);
          batch(group);
          continue;
        }
        if (plan === studio && nz === -1) {
          // Sunrise print over the headboard and a pair of linen curtains.
          shape(-1.93, 1.97, 0.12, 1.25, 0.9, 0.09, wood, 0.03);
          shape(-1.93, 1.97, 0.17, 1.14, 0.8, 0.04, white);
          shape(-1.93, 1.96, 0.2, 0.99, 0.64, 0.02, 0xf4bd82);
          shape(-1.76, 2.06, 0.22, 0.14, 0.14, 0.012, 0xffec9e, -1);
          shape(-2.08, 1.79, 0.225, 0.33, 0.14, 0.014, green, -1);
          shape(-1.78, 1.76, 0.24, 0.33, 0.1, 0.014, 0x789b79, -1);
          shape(0, 2.61, 0.21, 2.12, 0.045, 0.045, dark);
          for (const side of [-1, 1])
            for (let i = 0; i < 4; i++)
              shape(
                side * (0.66 + i * 0.094),
                1.89,
                0.19 + (i % 2) * 0.04,
                0.135,
                1.42,
                0.1,
                i % 2 ? 0xe1ac70 : 0xffdda4,
                0.045,
              );
          shape(1.61, 1.72, 0.19, 1.1, 0.09, 0.3, wood, 0.025);
          for (let i = 0; i < 4; i++) {
            shape(
              1.23 + i * 0.24,
              1.9,
              0.19,
              0.17,
              0.26,
              0.17,
              [white, green, red, gold][i],
              0.045,
            );
            shape(1.23 + i * 0.24, 2.05, 0.19, 0.18, 0.06, 0.18, dark, 0.026);
          }
        }
        shape(0, 0.49, 0, 1.62, 0.98, 0.14, finish.paint ? paint : accent);
        shape(0, 2.65, 0, 1.62, 0.38, 0.16, paint);
        const pane = new T.Mesh(
          new T.PlaneGeometry(1.64, 1.52),
          new T.MeshBasicMaterial({
            color: 0x9dd3df,
            transparent: true,
            opacity: 0.26,
            depthWrite: false,
            side: T.DoubleSide,
          }),
        );
        pane.position.y = 1.71;
        group.add(pane);
        for (const u of [0.34, 0.51]) {
          const glint = new T.Mesh(
            new T.PlaneGeometry(0.055, 0.79),
            new T.MeshBasicMaterial({
              color: 0xffffff,
              transparent: true,
              opacity: 0.4,
              depthWrite: false,
            }),
          );
          glint.position.set(u, 1.86, 0.03);
          glint.rotation.z = -0.35;
          group.add(glint);
        }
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
        const hinge = group;
        hinge.name = "door-hinge";
        hinge.position.set(0.77, 0, 0.105);
        group = new T.Group();
        hinge.add(group);
        group.position.set(-0.77, 0, -0.105);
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
        doors.push({ g: hinge, x: frame.position.x, z: frame.position.z });
      }
    }
  }
  batch(furniture);
  return {
    root,

    cells,
    skyline,
    refreshDoor() {
      if (portal) portal.needsUpdate = true;
    },
    slide(x: number, z: number) {
      if (leaf)
        leaf.position.x =
          -1.44 *
          T.MathUtils.smoothstep(
            1.1 - Math.hypot(x - entrance.x, z - entrance.z),
            0.1,
            0.85,
          );
      if (plan === studio)
        panel.position.z =
          -1.1 *
          T.MathUtils.clamp(
            (1.55 - Math.hypot(0.8 - x, 1.525 - z)) / 0.9,
            0,
            1,
          );
      for (const d of doors)
        d.g.rotation.y =
          Math.PI *
          T.MathUtils.clamp((2.95 - Math.hypot(d.x - x, d.z - z)) / 1.28, 0, 1);
    },
    cut(camera: T.Camera, targets: T.Vector3[]) {
      if (backdrop) {
        const eye = camera.position.clone().sub(targets[0]).normalize();
        backdrop.material.opacity = T.MathUtils.smoothstep(eye.y, 0.55, 0.74);
        backdrop.visible = backdrop.material.opacity > 0;
        village.visible = backdrop.material.opacity < 1;
        const player = targets[1];
        bathroom.visible =
          player.z < 0.55 && (camera.position.z < 0.55 || eye.y > 0.74);
      }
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
            Math.abs(eye.x + (goal.x - eye.x) * t) <
              3.2 + (frame.userData.extra ? 6 : 0) &&
            eye.y + (goal.y - eye.y) * t < 2.97
          );
        });
        upper.visible = upper.userData.panel.visible = !blocks;
        if (frame.userData.extra) frame.userData.extra.visible = !blocks;
      }

      for (const o of outside)
        o.g.visible =
          (camera.position.x - o.g.position.x) * o.x +
            (camera.position.z - o.g.position.z) * o.z <
          0;
    },
    apply(used: Record<string, boolean>, on: boolean, x: number, z: number) {
      lampX = x;
      lampZ = z;
      for (const [key, { g, shade }] of effects) {
        const active = used[key] ?? (!!shade && on);
        g.visible = active;
        if (shade) {
          const to = Number(active),
            old = lamps.get(shade);
          if (old?.to !== to) {
            const level = old?.level ?? to;
            lamps.set(shade, {
              from: level,
              level,
              to,
              start: performance.now(),
            });
          }
        }
      }
    },
    fadeLamps(now: number) {
      const lit: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [];
      let moving = false;
      for (const [shade, state] of lamps) {
        const t = T.MathUtils.smoothstep(now - state.start, 0, 550);
        state.level = T.MathUtils.lerp(state.from, state.to, t);
        shade.material.emissiveIntensity = state.level;
        if (state.level > 0) lit.push(shade);
        if (state.from !== state.to && t < 1) moving = true;
      }
      const dist = (m: T.Mesh) =>
        Math.hypot(m.position.x - lampX, m.position.z - lampZ);
      lit.sort((a, b) => dist(a) - dist(b));
      bulbs.forEach((b, i) => {
        b.intensity = lit[i]
          ? (plan === studio ? 2.6 : 6) * lit[i].material.emissiveIntensity
          : 0;
        if (lit[i]) b.position.copy(lit[i].position);
      });
      return moving;
    },
    dispose() {
      portal?.dispose();
      backdrop?.material.map?.dispose();
      root.traverse((m) => {
        if (m instanceof T.Mesh) {
          if (m instanceof T.InstancedMesh) m.dispose();
          m.geometry.dispose();
          m.material.dispose();
        }
      });

      root.removeFromParent();
    },
  };
}
