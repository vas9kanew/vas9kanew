import { layout, type Furniture } from "../shared/layout.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { landscape, rug, texture } from "./art.js";
import { room } from "../shared/world.js";

export function bedroom(scene: T.Scene, plan = layout) {
  const oak = 0xaa613a,
    dark = 0x663628,
    honey = 0xdc9555,
    cream = 0xffe6bc,
    pine = 0x316764,
    brass = 0xf2b754;
  const wood = [0xb96c43, 0xc77d4a, 0xd48b55, 0xc27b50];
  const covers = [0xc95632, 0x437270, 0xf3b343, 0x903e31, 0x587382, cream];
  const materials = new Map<number, T.MeshStandardMaterial>();
  const group = new T.Group();
  scene.add(group);
  function mesh(
    g: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
  ) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({ color, roughness: 0.9 }),
      );
    const m = new T.Mesh(g, materials.get(color)!);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  }
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    r = 0,
  ) =>
    mesh(
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
    );
  function ball(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
  ) {
    const m = mesh(new T.SphereGeometry(1, 16, 12), c, x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  const cyl = (
    x: number,
    y: number,
    z: number,
    t: number,
    b: number,
    h: number,
    c: number,
  ) => mesh(new T.CylinderGeometry(t, b, h, 32), c, x, y, z);
  function print(
    map: T.Texture,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    flat = false,
    glow = false,
  ) {
    const mat = glow
      ? new T.MeshBasicMaterial({ map })
      : new T.MeshStandardMaterial({ map });
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    if (flat) m.rotation.x = -Math.PI / 2;
    m.receiveShadow = !glow;
    scene.add(m);
  }
  const fade = texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#ffffffef");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  function shadow(x: number, y: number, z: number, w: number, d: number) {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: fade,
        color: 0x341122,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y + 0.008, z);
    scene.add(m);
  }
  function plant(x: number, y: number, z: number, s: number, pot: number) {
    cyl(x, y + 0.18 * s, z, 0.22 * s, 0.15 * s, 0.36 * s, pot);
    cyl(x, y + 0.34 * s, z, 0.235 * s, 0.235 * s, 0.07 * s, pot);
    cyl(x, y + 0.38 * s, z, 0.21 * s, 0.21 * s, 0.02 * s, dark);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        r = i * 0.026 * s,
        h = (0.82 - i * 0.024) * s;
      const leaf = ball(
        x + Math.cos(a) * r,
        y + h,
        z + Math.sin(a) * r,
        0.105 * s,
        0.36 * s,
        0.062 * s,
        [0x38745b, 0x78a44f, 0x477f48, 0x9fbb54][i % 4],
      );
      leaf.rotation.order = "YXZ";
      leaf.rotation.y = -a;
      leaf.rotation.z = -0.12 * i;
    }
  }
  function books(x: number, y: number, z: number, n: number) {
    for (let i = 0; i < n; i++) {
      const h = 0.36 + ((i * 3) % 5) * 0.05,
        u = x + i * 0.115;
      box(u, y + h / 2, z, 0.11, h, 0.28, covers[i % 6], 0.012);
      box(u, y + h * 0.77, z + 0.14, 0.095, 0.024, 0.008, brass);
    }
  }
  // Plank floor and two-tone wainscot
  box(0, -0.125, 1, 8.6, 0.16, 13, dark);
  for (let i = 0; i < 22; i++)
    for (let j = -1; j < 5; j++)
      box(
        -4.1 + i * 0.39,
        -0.026,
        -3 + (i % 3) * 0.86 + j * 2.59,
        0.387,
        0.05,
        2.58,
        wood[(i * 7 + j + 4) % 4],
      );
  const plaster = 0xffd9a1,
    wall = 0x628779;
  for (const side of [-1, 1]) {
    box(side * 4.32, 2.7, 2.5, 0.14, 5.4, 12, plaster);
    box(side * 4.22, 0.58, 1, 0.09, 1.16, 9, wall);
    for (const y of [0.1, 1.16]) box(side * 4.15, y, 1, 0.13, 0.12, 9, oak);
    for (let j = 0; j < 18; j++)
      box(side * 4.16, 0.59, -3 + j * 0.5, 0.05, 0.99, 0.055, pine);
  }
  box(0, 0.59, -3.08, 8.6, 1.18, 0.16, wall);
  box(0, 4.66, -3.08, 8.6, 1.74, 0.16, plaster);
  box(-3.74, 2.48, -3.08, 1.12, 2.62, 0.16, plaster);
  box(2.43, 2.48, -3.08, 3.76, 2.62, 0.16, plaster);
  for (let j = 0; j < 18; j++)
    box(-4 + j * 0.5, 0.59, -2.98, 0.055, 1, 0.06, pine);
  for (const y of [0.1, 1.16]) box(0, y, -2.94, 8.45, 0.12, 0.13, oak);
  box(0, 5.45, 2, 9, 0.1, 12, cream);
  // Recessed window
  print(landscape(), -1.315, 2.48, -3.24, 4.12, 2.86, false, true);
  for (const x of [-3.18, 0.55, -1.315])
    box(x, 2.49, -2.96, 0.093, 2.72, 0.2, honey, 0.018);
  for (const y of [1.21, 3.23, 3.8])
    box(-1.315, y, -2.94, 3.86, 0.093, 0.2, honey, 0.018);
  box(-1.315, 1.205, -2.78, 4.18, 0.13, 0.54, oak, 0.035);
  box(-1.315, 4.04, -2.67, 4.85, 0.065, 0.08, dark);
  for (const side of [-1, 1]) {
    ball(-1.315 + side * 2.42, 4.04, -2.67, 0.09, 0.09, 0.09, brass);
    for (let j = 0; j < 7; j++) {
      const x = -1.315 + side * (1.61 + j * 0.107);
      box(
        x,
        2.48,
        -2.67 + 0.062 * Math.sin(j * 2),
        0.165,
        3.09 - (j % 3) * 0.025,
        0.134,
        0xd97842,
        0.065,
      );
      cyl(x, 3.99, -2.67, 0.025, 0.025, 0.16, brass);
    }
  }
  plant(-2.34, 1.28, -2.65, 0.71, cream);
  // Track both batched geometry and standalone lights, textures and shadows.
  function placement(key: Furniture) {
    const from = group.children.length,
      separate = scene.children.length;
    return () => {
      const [x, z] = plan.offsets[key] ?? [0, 0];
      for (const node of [
        ...group.children.slice(from),
        ...scene.children.slice(separate),
      ]) {
        node.position.x += x;
        node.position.z += z;
      }
    };
  }
  let place = placement("bed");
  // Bed, folded quilt and pillows
  shadow(2.1, 0.031, -0.35, 4.9, 5.6);
  for (const x of [1, 3.35])
    for (const z of [-2.46, 1.07])
      box(x, 0.23, z, 0.18, 0.46, 0.18, dark, 0.03);
  box(2.16, 0.43, -0.72, 2.8, 0.32, 4.1, oak, 0.07);
  box(2.16, 1, -2.65, 2.86, 1.68, 0.19, dark, 0.09);
  box(2.16, 1.26, -2.53, 2.62, 0.96, 0.15, honey, 0.074);
  for (let j = 0; j < 9; j++)
    box(0.99 + j * 0.29, 1.29, -2.445, 0.26, 0.85, 0.055, oak, 0.026);
  box(2.16, 0.73, -0.72, 2.68, 0.45, 3.98, cream, 0.205);
  box(2.16, 0.89, -0.13, 2.86, 0.49, 3.06, 0x358688, 0.218);
  box(2.16, 1.084, -1.42, 2.87, 0.28, 0.49, 0x78b7a5, 0.13);
  for (const x of [1.54, 2.77]) {
    const p = box(x, 1.21, -2.04, 1.22, 0.43, 0.93, 0xffefd2, 0.21);
    p.rotation.x = 0.49;
    p.rotation.z = x < 2 ? 0.08 : -0.08;
  }
  box(2.18, 1.38, -1.77, 0.8, 0.66, 0.34, 0xffac30, 0.16).rotation.x = -0.32;
  ball(2.18, 1.38, -1.6, 0.063, 0.056, 0.023, oak);
  box(2.16, 1.128, 0.745, 2.94, 0.133, 0.887, 0xe59835, 0.059);
  for (const x of [0.742, 3.578]) {
    box(x, 0.9, 0.745, 0.105, 0.55, 0.888, 0xe59835, 0.046);
    for (let i = 0; i < 16; i++)
      cyl(x, 0.58, 0.34 + i * 0.054, 0.014, 0.019, 0.14, cream);
  }
  for (const z of [0.39, 0.46, 1.03, 1.1])
    box(2.16, 1.197, z, 2.826, 0.009, 0.025, cream);
  place();
  print(rug(), -0.76, 0.018, 1.32, 4.28, 2.86, true);
  for (let i = 0; i < 64; i++)
    for (const z of [-0.15, 2.79])
      box(-2.86 + i * 0.067, 0.016, z, 0.032, 0.013, 0.12, cream);
  place = placement("cabinet");
  // Bedside cabinet and brass reading lamp
  const lx = 0.11,
    lz = -2.03;
  shadow(lx, 0, lz, 1.9, 1.75);
  box(lx, 0.455, lz, 1.04, 0.88, 0.85, oak, 0.06);
  box(lx, 0.93, lz, 1.14, 0.109, 0.95, honey, 0.036);
  for (const y of [0.3, 0.67]) {
    box(lx, y, -1.588, 0.91, 0.32, 0.08, honey, 0.028);
    ball(lx, y, -1.51, 0.072, 0.072, 0.054, brass);
  }
  cyl(lx, 1.034, lz, 0.196, 0.24, 0.092, brass);
  ball(lx, 1.237, lz, 0.175, 0.22, 0.175, pine);
  cyl(lx, 1.49, lz, 0.038, 0.038, 0.3, brass);
  const shade = cyl(lx, 1.73, lz, 0.234, 0.379, 0.51, 0xffdc89);
  shade.name = room.lamp;
  shade.castShadow = false;
  shade.receiveShadow = false;
  scene.attach(shade);
  for (const y of [1.47, 1.99]) {
    const r = y < 1.5 ? 0.38 : 0.24;
    cyl(lx, y, lz, r, r, 0.024, brass);
  }
  const lamp = new T.PointLight(0xffaa45, 5, 4, 1.65);
  lamp.position.set(lx, 1.7, lz + 0.12);
  scene.add(lamp);
  const aura = new T.Sprite(
    new T.SpriteMaterial({
      map: fade,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      color: 0xff992a,
      opacity: 0.45,
    }),
  );
  aura.position.set(lx, 1.74, lz + 0.39);
  aura.scale.setScalar(2.4);
  scene.add(aura);
  place();
  // Floating shelves
  for (const y of [2.48, 3.53]) {
    box(2.44, y, -2.77, 2.77, 0.105, 0.47, oak, 0.032);
    for (const x of [1.38, 3.5])
      box(x, y - 0.163, -2.85, 0.08, 0.32, 0.12, dark).rotation.x = 0.59;
  }
  books(1.37, 2.54, -2.76, 6);
  plant(3.32, 2.54, -2.75, 0.74, 0xd96d42);
  books(2.83, 3.59, -2.76, 7);
  plant(1.52, 3.59, -2.76, 0.69, pine);
  for (let i = 0; i < 3; i++)
    box(2.31, 3.64 + i * 0.107, -2.76, 0.52, 0.098, 0.31, covers[3 - i], 0.018);
  // Small mantel clock
  cyl(2.517, 2.85, -2.74, 0.29, 0.29, 0.15, dark).rotation.x = Math.PI / 2;
  cyl(2.517, 2.85, -2.65, 0.24, 0.24, 0.03, cream).rotation.x = Math.PI / 2;
  box(2.56, 2.91, -2.624, 0.024, 0.162, 0.01, dark).rotation.z = -0.61;
  box(2.47, 2.89, -2.621, 0.02, 0.117, 0.01, dark).rotation.z = 0.89;
  box(2.517, 2.58, -2.74, 0.6, 0.09, 0.23, dark, 0.02);
  place = placement("desk");
  // Writing desk, open notebook, stool
  shadow(-3.36, 0.025, 0.05, 3.06, 4.8);
  box(-3.5, 1.19, -0.15, 1.34, 0.158, 2.93, honey, 0.047);
  for (const x of [-3.99, -3.01])
    for (const z of [-1.41, 1.09])
      box(x, 0.579, z, 0.16, 1.18, 0.16, oak, 0.024);
  box(-3.5, 0.91, -0.15, 1.16, 0.42, 2.73, oak, 0.036);
  for (let i = 0; i < 3; i++) {
    box(-2.913, 0.918, -1.047 + i * 0.896, 0.055, 0.32, 0.83, honey, 0.025);
    ball(-2.85, 0.918, -1.047 + i * 0.896, 0.051, 0.057, 0.057, brass);
  }
  plant(-3.58, 1.27, -1.12, 1.05, 0xe57547);
  for (const z of [-0.44, -0.047])
    box(-3.34, 1.31, z, 0.596, 0.067, 0.39, cream, 0.031).rotation.x =
      z < -0.1 ? -0.09 : 0.09;
  box(-3.31, 1.366, -0.087, 0.43, 0.02, 0.022, dark).rotation.y = -0.27;
  for (let i = 0; i < 3; i++)
    box(
      -3.56,
      1.333 + i * 0.13,
      0.845,
      0.55,
      0.122,
      0.78,
      covers[i],
      0.023,
    ).rotation.y = 0.13 * (i - 1);
  place();
  place = placement("seat");
  shadow(-2.22, 0.021, 0.285, 1.66, 1.52);
  for (const x of [-2.47, -1.97])
    for (const z of [0.039, 0.541]) cyl(x, 0.341, z, 0.048, 0.063, 0.69, oak);
  cyl(-2.22, 0.67, 0.285, 0.456, 0.46, 0.106, oak);
  cyl(-2.22, 0.76, 0.285, 0.41, 0.427, 0.11, pine);
  place();
  place = placement("fern");
  plant(-3.58, 0, 2.18, 1.65, 0xd37349);
  place();
  place = placement("palm");
  plant(3.76, 0, 2.14, 1.52, cream);
  place();
  // Batch static shapes by finish, preserving lamp as a pickable mesh.
  group.updateMatrixWorld();
  for (const material of materials.values()) {
    const parts = (group.children as T.Mesh[])
      .filter((m) => m.material === material)
      .map((m) => {
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
        return g.applyMatrix4(m.matrixWorld);
      });
    if (!parts.length) continue;
    const m = new T.Mesh(mergeGeometries(parts), material);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  scene.remove(group);
  return {
    shade,
    set(on: boolean) {
      lamp.visible = aura.visible = on;
      shade.material.emissive.setHex(on ? 0xffb74a : 0x000000);
      shade.material.emissiveIntensity = 1.45;
    },
  };
}
