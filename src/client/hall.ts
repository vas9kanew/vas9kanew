import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { address, doors, numberOf } from "../shared/building.js";

export function hall(unit: number, floor: number) {
  const root = new T.Group(),
    rear = new T.Group(),
    front = new T.Group();
  root.add(rear, front);
  const home = address(unit);
  const palette = [0x326e65, 0x587490, 0xb65d44, 0x74638d];
  const trim = palette[floor - 1],
    dark = 0x473433,
    oak = 0xaa6139,
    cream = 0xffe5b5,
    gold = 0xeab557,
    ivory = 0xffefce;
  const paint = new Map<number, T.MeshStandardMaterial>();
  function box(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    r = 0,
  ) {
    if (!paint.has(color))
      paint.set(
        color,
        new T.MeshStandardMaterial({
          color,
          roughness: 0.78,
          emissive: color === 0xffde82 ? 0xffae3a : 0,
          emissiveIntensity: 0.75,
        }),
      );
    const mesh = new T.Mesh(
      r < 0
        ? new T.IcosahedronGeometry(1, 1)
        : r
          ? new RoundedBoxGeometry(w, h, d, 1, r)
          : new T.BoxGeometry(w, h, d),
      paint.get(color),
    );
    if (r < 0) mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function plaque(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    label: string,
    bg: string,
    fg: string,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 128;
    const c = canvas.getContext("2d")!;
    c.fillStyle = bg;
    c.fillRect(0, 0, 320, 128);
    c.strokeStyle = fg;
    c.lineWidth = 5;
    c.strokeRect(6, 6, 308, 116);
    c.fillStyle = fg;
    c.font = "bold 86px Georgia";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(label, 160, 66, 290);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const sign = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map }),
    );
    sign.position.set(x, y, z);
    rear.add(sign);
  }
  const floorBox = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    r = 0,
  ) => box(root, x, y, z, w, h, d, c, r);
  const wall = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    r = 0,
  ) => box(rear, x, y, z, w, h, d, c, r);
  floorBox(0, -0.36, 0, 12.25, 0.54, 5.4, dark, 0.09);
  floorBox(0, -0.12, 0, 12.3, 0.14, 5.45, oak, 0.04);
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 7; j++)
      floorBox(
        (i - 7.5) * 0.75,
        -0.04,
        (j - 3) * 0.75,
        0.744,
        0.08,
        0.744,
        (i + j) % 2 ? 0xe1b78a : 0xf6d6ab,
      );
  floorBox(0, 0.012, 0.17, 11.5, 0.026, 1.42, trim, 0.01);
  for (const s of [-1, 1])
    for (const k of [0.53, 0.61])
      floorBox(0, 0.029, 0.17 + s * k, 11.45, 0.008, 0.035, gold);
  for (let i = -5; i <= 5; i++)
    floorBox(i, 0.03, 0.17, 0.27, 0.008, 0.27, cream).rotation.y = Math.PI / 4;
  const sill = new T.Group();
  root.add(sill);
  const gap = home.floor === floor ? doors[home.door] : undefined;
  const spans =
    gap === undefined
      ? [[-6, 6]]
      : [
          [-6, gap - 0.86],
          [gap + 0.86, 6],
        ];
  for (const [from, to] of spans) {
    const mid = (from + to) / 2,
      w = to - from;
    box(sill, mid, 0.32, -2.44, w, 0.64, 0.22, trim);
    box(sill, mid, 0.67, -2.44, w, 0.09, 0.25, oak);
    box(sill, mid, 0.13, -2.31, w, 0.06, 0.04, gold);
    wall(mid, 1.75, -2.44, w, 3.5, 0.26, cream);
    wall(mid, 0.59, -2.28, w, 1.18, 0.1, trim);
    for (const y of [0.12, 1.17, 3.26, 3.48])
      wall(mid, y, -2.23, w, 0.12, 0.2, y === 1.17 ? gold : oak);
    for (let a = from + 0.19; a < to; a += 0.39)
      wall(a, 0.61, -2.21, 0.036, 0.94, 0.05, dark);
  }
  for (const [i, x] of doors.entries()) {
    const own = home.floor === floor && home.door === i;
    if (own) {
      for (const s of [-1, 1]) {
        wall(x + s * 0.83, 1.31, -2.3, 0.13, 2.62, 0.56, oak);
        box(sill, x + s * 0.83, 0.42, -2.4, 0.16, 0.84, 0.3, oak);
        box(sill, x + s * 0.83, 0.85, -2.4, 0.19, 0.08, 0.35, gold);
      }
      floorBox(x, 0.025, -2.18, 1.55, 0.04, 0.92, 0xf4bb53);
      floorBox(x, 0.025, -1.42, 1.42, 0.04, 0.65, 0x147665);
      plaque(
        x + 0.99,
        1.73,
        -2.04,
        0.47,
        0.28,
        String(numberOf(floor, i)),
        "#155d4d",
        "#fff0b2",
      );
      continue;
    }
    const color = 0x985236;
    wall(x, 1.33, -2.16, 1.69, 2.66, 0.24, dark, 0.04);
    wall(x, 1.29, -2, 1.43, 2.58, 0.13, color, 0.03);
    for (const side of [-1, 1])
      wall(x + 0.78 * side, 1.3, -1.99, 0.1, 2.6, 0.18, oak, 0.02);
    wall(x, 2.6, -2, 1.76, 0.12, 0.2, gold, 0.025);
    for (const y of [0.55, 1.68]) {
      wall(x, y, -1.923, 1.16, y < 1 ? 0.74 : 1.22, 0.056, 0xc07d4c, 0.025);
      wall(x, y, -1.885, 1.02, y < 1 ? 0.59 : 1.07, 0.05, color, 0.02);
    }
    wall(x + 0.5, 1.08, -1.814, 0.1, 0.105, 0.1, gold, -1);
    wall(x, 0.7, -1.84, 0.46, 0.08, 0.05, gold);
    plaque(
      x,
      1.84,
      -1.84,
      0.9,
      0.38,
      String(numberOf(floor, i)),
      "#422f2a",
      "#ffd793",
    );
    floorBox(x, 0.024, -1.42, 1.42, 0.04, 0.65, 0x855139, 0.018);
  }
  wall(0, 1.47, -2.12, 2.02, 2.94, 0.33, dark, 0.04);
  const panels = [new T.Group(), new T.Group()];
  rear.add(...panels);
  wall(0, 1.23, -1.948, 1.65, 2.46, 0.02, 0x25353a);
  for (const y of [0.21, 1.04, 2.27])
    wall(0, y, -1.925, 1.59, 0.058, 0.025, y === 2.27 ? 0xffde82 : gold);
  for (const s of [-1, 1]) {
    const wall = box.bind(null, panels[s === 1 ? 1 : 0]);
    wall(s * 0.425, 1.26, -1.91, 0.83, 2.52, 0.14, 0x637b7a, 0.025);
    for (const u of [0.09, 0.74])
      wall(s * u, 1.26, -1.82, 0.036, 2.44, 0.04, gold);
    wall(s * 0.42, 1.65, -1.82, 0.43, 0.64, 0.045, 0x34464c, 0.025);
    wall(s * 0.42, 1.65, -1.78, 0.32, 0.52, 0.031, 0xffde82, 0.02);
  }
  plaque(0, 2.73, -1.91, 0.97, 0.36, "▲ " + floor + " ▼", "#243434", "#ffd27c");
  for (const x of [-5.67, -3.25, 3.25, 5.67]) {
    wall(x, 2.18, -2.16, 0.15, 0.84, 0.18, dark);
    wall(x, 2.27, -2, 0.34, 0.48, 0.35, 0xffde82, 0.08);
    for (const y of [2, 2.54]) wall(x, y, -2, 0.39, 0.07, 0.39, oak, 0.03);
  }
  for (const s of [-1, 1]) {
    const end = new T.Group();
    root.add(end);
    end.position.x = s * 6;
    end.userData.side = s;
    box(end, 0, 0.49, 0, 0.16, 0.98, 5.2, trim);
    for (const z of [-2.38, -0.85, 0.85, 2.38])
      box(end, 0, 1.95, z, 0.15, 2.85, 0.13, oak);
    for (const y of [1, 2.27, 3.4]) box(end, 0, y, 0, 0.25, 0.12, 5.15, oak);
    for (let i = 0; i < 3; i++)
      box(end, 0, 2.17, (i - 1) * 1.56, 0.05, 2.28, 1.45, 0xa1d9d8);
    const x = s * 5.4;
    box(front, x, 0.31, 2.12, 0.66, 0.62, 0.62, 0xc46e43, 0.1);
    for (let j = 0; j < 7; j++)
      box(
        front,
        x + Math.sin(j * 4) * 0.22,
        0.75 + j * 0.11,
        2.12 + Math.cos(j * 4) * 0.17,
        0.26,
        0.32,
        0.22,
        j % 2 ? 0x46835b : 0x83a648,
        -1,
      );
    box(front, s * 2.85, 0.28, 2.23, 2.65, 0.55, 0.65, oak, 0.04);
    box(front, s * 2.85, 0.62, 2.23, 2.72, 0.22, 0.72, trim, 0.1);
    box(front, s * 2.85, 0.85, 2.52, 2.72, 0.72, 0.18, trim, 0.07);
    for (const k of [-1, 1])
      box(
        front,
        s * 2.85 + k,
        0.91,
        2.24,
        0.52,
        0.47,
        0.22,
        k === 1 ? gold : ivory,
        0.07,
      );
  }
  if (floor === 1) {
    box(front, 0, 0.69, 2.32, 2.1, 1.38, 0.42, dark, 0.05);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        box(
          front,
          (i - 1.5) * 0.49,
          0.23 + j * 0.31,
          2.09,
          0.46,
          0.28,
          0.06,
          trim,
        );
        box(
          front,
          (i - 1.5) * 0.49,
          0.25 + j * 0.31,
          2.04,
          0.27,
          0.047,
          0.04,
          gold,
        );
      }
  } else {
    box(front, 0, 0.33, 2.34, 2, 0.65, 0.43, oak, 0.04);
    for (let i = 0; i < 10; i++)
      box(
        front,
        i * 0.18 - 0.81,
        0.46,
        2.1,
        0.15,
        0.28,
        0.17,
        [0x377065, cream, gold, 0xc06546][i % 4],
      );
  }
  const fill = new T.DirectionalLight(0xffe2b4, 1.18);
  fill.position.set(1, 4, 5);
  root.add(fill);
  const pool = new T.Mesh(
    new T.PlaneGeometry(180, 180),
    new T.MeshBasicMaterial({ color: 0x314e50, fog: false }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -0.7;
  root.add(pool);
  for (const parent of [
    root,
    front,
    rear,
    ...root.children.filter((o) => o.userData.side),
  ]) {
    const groups = new Map<T.Material, T.BufferGeometry[]>();
    for (const m of [...parent.children]) {
      if (!(m instanceof T.Mesh) || !m.material.isMeshStandardMaterial)
        continue;
      m.updateMatrix();
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      g.applyMatrix4(m.matrix);
      if (!groups.has(m.material)) groups.set(m.material, []);
      groups.get(m.material)!.push(g);
      m.removeFromParent();
    }
    for (const [mat, parts] of groups) {
      const mesh = new T.Mesh(mergeGeometries(parts), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
    }
  }
  return {
    root,
    floor,
    pool,
    fill,
    cells: [{ id: 0, x: 0, z: 0, left: 0, right: 0 }],
    open(t: number) {
      for (const [i, panel] of panels.entries()) {
        panel.scale.x = 1 - 0.95 * t;
        panel.position.x = (i ? 1 : -1) * 0.8 * t;
      }
    },
    apply() {},
    slide() {},
    skyline() {},
    fadeLamps() {
      return false;
    },
    cut(camera: T.Camera, _targets?: T.Vector3[], inside = false) {
      rear.visible = !inside && camera.position.z - root.position.z > -2.25;
      sill.visible = !rear.visible;
      pool.visible = !inside;
      fill.visible = !inside;
      for (const o of root.children)
        if (o.userData.side)
          o.visible =
            (camera.position.x - root.position.x) * o.userData.side < 6;
    },
    dispose() {
      root.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.geometry.dispose();
          m.material.map?.dispose();
          m.material.dispose();
        }
      });
      root.removeFromParent();
    },
  };
}
