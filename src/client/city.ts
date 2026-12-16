import * as T from "three";
// One instanced batch per silhouette, shared by all plots.
export function city(root: T.Group, x: number, z: number) {
  const material = new T.MeshLambertMaterial();
  const windows = new T.MeshBasicMaterial();
  const mist = new T.Color(0xc3d2c7);
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const matrix = new T.Matrix4();
  function batch(
    geometry: T.BufferGeometry,
    max: number,
    mat: T.Material = material,
  ) {
    const mesh = new T.InstancedMesh(geometry, mat, max);
    mesh.count = 0;
    root.add(mesh);
    return (
      a: number,
      y: number,
      b: number,
      w: number,
      h: number,
      d: number,
      color: number,
      haze = 0.45,
    ) => {
      matrix.makeScale(w, h, d).setPosition(x + a, y, z + b);
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.setColorAt(mesh.count++, new T.Color(color).lerp(mist, haze));
    };
  }
  const box = batch(new T.BoxGeometry(), 2400);
  const roof = batch(
    new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4),
    400,
  );
  const tree = batch(new T.IcosahedronGeometry(1, 0), 1000);
  const glow = batch(new T.BoxGeometry(), 1200, windows);
  box(0, -7.3, 0, 155, 0.6, 155, 0x779962);
  for (let i = -9; i <= 9; i++) {
    box(i * 7 - 3.5, -6.98, 0, 1.45, 0.02, 140, 0xbbaa84);
    box(0, -6.96, i * 7 - 3.5, 140, 0.02, 1.45, 0xbbaa84);
    for (let j = -9; j <= 9; j++) {
      const a = i * 7 + rnd() - 0.5,
        b = j * 7 + rnd() - 0.5,
        r = Math.hypot(a, b);
      if (r < 12) continue;
      const haze = Math.min(0.92, 0.32 + r * 0.008);
      const h = rnd() < 0.33 ? 3.45 : 2.22,
        w = 3 + rnd(),
        d = 2.4 + rnd();
      box(a, -7 + h / 2, b, w, h, d, 0xe9c995, haze);
      roof(
        a,
        -7 + h + 0.73,
        b,
        w + 0.48,
        1.5,
        d + 0.48,
        [0x994635, 0x445f69, 0x875548][Math.floor(rnd() * 3)],
        haze,
      );
      box(a + 0.89, h - 6, b, 0.4, 1.2, 0.42, 0x945f4c, haze);
      for (const k of [-1, 1])
        glow(a + k * 0.94, h - 7.94, b, 0.72, 0.8, d + 0.04, 0xffde97, haze);
      glow(a, h - 7.94, b, w + 0.04, 0.8, 0.79, 0xffde97, haze);
      box(a, -6.26, b + d / 2, 0.69, 1.48, 0.06, 0x644731, haze);
      for (const k of [-1, 1]) {
        const t = 1 + rnd() * 0.72;
        tree(
          a + 2.57 * k,
          -7 + t,
          b + 2.25,
          0.92,
          t,
          0.95,
          k > 0 ? 0x336749 : 0x7c942f,
          haze,
        );
      }
    }
  }
  return (phase: number) =>
    windows.color.setHex([0x8f9391, 0x687f92, 0xffd896, 0xffb55e][phase]);
}
