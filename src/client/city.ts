import * as T from "three";
// One instanced batch per silhouette, shared by all plots.
export function city(root: T.Group, x: number, z: number) {
  const material = new T.MeshLambertMaterial();
  const windows = new T.MeshBasicMaterial();
  const mist = new T.Color(0xc3d2c7);
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const matrix = new T.Matrix4();
  let yaw = 0,
    cx = 0,
    cz = 0;
  const scale = new T.Vector3();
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
      matrix
        .makeRotationY(yaw)
        .scale(scale.set(w, h, d))
        .setPosition(
          x + cx + a * Math.cos(yaw) + b * Math.sin(yaw),
          y,
          z + cz + b * Math.cos(yaw) - a * Math.sin(yaw),
        );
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
  const glow = batch(new T.BoxGeometry(), 2600, windows);
  box(0, -7.3, 0, 155, 0.6, 155, 0x779962);
  // Sample the street centreline and orient plots along the tangent.
  const bend = (u: number) => 3.6 * Math.sin(u / 14) + 1.4 * Math.sin(u / 7);
  for (let row = -4; row <= 4; row++) {
    const road = (u: number) => row * 16 + bend(u + row * 6);
    for (let u = -72; u < 72; u += 2) {
      const delta = road(u + 2) - road(u);
      yaw = -Math.atan2(delta, 2);
      cx = u + 1;
      cz = road(u) + delta / 2;
      box(0, -6.97, 0, Math.hypot(2, delta) + 0.3, 0.035, 2.35, 0xc7b69d);
    }
    for (const side of [-1, 1]) {
      for (let u = -66 + rnd() * 6; u < 68; u += 7.4 + rnd() * 2.6) {
        if (
          Math.abs(u) < 3.8 ||
          Math.abs(u - 37) < 3.5 ||
          Math.abs(u + 39) < 3.5
        )
          continue;
        const tangent = Math.atan2(road(u + 1) - road(u - 1), 2);
        yaw = -tangent + (side > 0 ? Math.PI : 0) + (rnd() - 0.5) * 0.21;
        cx = u - side * Math.sin(tangent) * 4.6;
        cz = road(u) + side * Math.cos(tangent) * 4.6;
        const r = Math.hypot(cx, cz);
        if (r < 12) {
          for (const side of [-1, 1]) {
            const t = 1.3 + rnd() * 0.8;
            tree(side * 1.4, -7 + t, 0.32, 1.14, t, 1.2, 0x578444, 0.42);
          }
          continue;
        }
        const haze = Math.min(0.91, 0.28 + r * 0.009);
        const storeys = 1 + Math.floor(rnd() * 3),
          h = storeys * 1.62 + 0.2;
        const w = 3 + rnd() * 2,
          d = 2.6 + rnd() * 1.35;
        const facade = [0xffdda8, 0xe8afa1, 0xf3e1bf, 0x8ebcb1][
          Math.floor(rnd() * 4)
        ];
        const tile = [0x994635, 0x435f69, 0x875548, 0x53657b][
          Math.floor(rnd() * 4)
        ];
        const style = Math.floor(rnd() * 4);
        if (rnd() > 0.1) {
          box(0, -7 + h / 2, 0, w, h, d, facade, haze);
          if (style === 0)
            box(0, h - 6.86, 0, w + 0.33, 0.32, d + 0.33, tile, haze);
          else roof(0, h - 6.33, 0, w + 0.52, 1.36, d + 0.52, tile, haze);
          if (style === 2 || style === 3) {
            const wing = style === 2 ? 1.8 : 3.1;
            box(w * 0.43, -7 + wing / 2, 0.91, 1.94, wing, 2.9, facade, haze);
            roof(w * 0.43, -6.52 + wing, 0.91, 2.26, 1, 3.25, tile, haze);
            glow(w * 0.43, wing - 7.72, 0.91, 0.7, 0.67, 2.94, 0xffde97, haze);
          }
          if (style === 1)
            box(-0.77, h - 6.11, 0, 0.39, 1.35, 0.42, 0x934d33, haze);
          for (let level = 0; level < storeys; level++) {
            for (const k of [-1, 1])
              glow(
                k * w * 0.29,
                -6 + level * 1.62,
                0,
                0.68,
                0.68,
                d + 0.04,
                0xffde97,
                haze,
              );
            glow(0, -6 + level * 1.62, 0, w + 0.04, 0.68, 0.81, 0xffde97, haze);
          }
          box(0, -6.26, d / 2, 0.69, 1.48, 0.06, 0x644731, haze);
        }
        for (let i = 0; i < 3; i++) {
          const t = 1 + rnd() * 1.58;
          tree(
            -3 + rnd() * 0.6,
            -7 + t,
            i * 1.72 - 1.8,
            0.97,
            t,
            0.99,
            i === 1 ? 0x33705a : 0x7c942f,
            haze,
          );
        }
      }
    }
  }
  yaw = 0;
  cx = cz = 0;
  for (const a of [-39, 0, 37]) box(a, -6.93, 0, 2, 0.02, 146, 0xc7b69d);
  return (phase: number) =>
    windows.color.setHex([0x8f9391, 0x687f92, 0xffd896, 0xffb55e][phase]);
}
