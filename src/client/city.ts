import * as T from "three";
// Rooftops stay below the apartment floor so the skyline never hides a room.
export function city(root: T.Group, x: number, z: number) {
  const blocks = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial(),
    6000,
  );
  const m = new T.Matrix4(),
    mist = new T.Color(0xd2d8d2);
  let seed = 19,
    n = 0;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function put(
    a: number,
    y: number,
    b: number,
    w: number,
    h: number,
    d: number,
    color: T.Color,
  ) {
    m.makeScale(w, h, d).setPosition(a, y, b);
    blocks.setMatrixAt(n, m);
    blocks.setColorAt(n++, color);
  }
  for (let i = -11; i <= 11; i++)
    for (let j = -11; j <= 11; j++) {
      const r = Math.hypot(i, j);
      if (r < 3.1 || r > 11) continue;
      const a = x + i * 5 + random(),
        b = z + j * 5 + random(),
        w = 2 + random() * 2,
        d = 2 + random() * 2;
      const top = -2 - random() * 10;
      const col = new T.Color(
        [0x597080, 0x778b90, 0x918e86][Math.floor(random() * 3)],
      ).lerp(mist, 0.38 + r * 0.045);
      put(a, top - 14, b, w, 28, d, col);
      put(
        a,
        top + 0.31,
        b,
        w * 0.58,
        0.65,
        d * 0.56,
        col.clone().multiplyScalar(0.93),
      );
      for (let l = 1; l < 7; l++) {
        const stripe = col.clone().multiplyScalar(random() > 0.8 ? 1.17 : 0.89);
        put(a, top - l * 1.22, b, w + 0.03, 0.28, d + 0.03, stripe);
      }
    }
  blocks.count = n;
  root.add(blocks);
  const districts: { g: T.InstancedMesh; dx: number; dz: number }[] = [];
  for (let sector = 0; sector < 12; sector++) {
    const a = (sector * Math.PI) / 6;
    const g = new T.InstancedMesh(blocks.geometry, blocks.material, 24);
    for (let j = 0; j < 12; j++) {
      const angle = a + ((j - 6) * Math.PI) / 72,
        h = random() * 10 + 2;
      const dx = x + Math.sin(angle) * 34,
        dz = z + Math.cos(angle) * 34;
      m.makeScale(1.3 + random(), h + 16, 2).setPosition(dx, h / 2 - 8, dz);
      g.setMatrixAt(j * 2, m);
      m.makeScale(1, 0.9, 1).setPosition(dx, h + 0.4, dz);
      g.setMatrixAt(j * 2 + 1, m);
      const col = new T.Color(0x8fa5ae).lerp(mist, 0.36 + random() * 0.44);
      g.setColorAt(j * 2, col);
      g.setColorAt(j * 2 + 1, col);
    }
    root.add(g);
    districts.push({ g, dx: Math.sin(a), dz: Math.cos(a) });
  }
  return (camera: T.Camera) => {
    const v = camera.getWorldDirection(new T.Vector3());
    for (const o of districts) o.g.visible = v.x * o.dx + v.z * o.dz > 0.23;
  };
}
