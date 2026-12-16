import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { batchPaint } from "./batch.js";
import { parking, stop } from "../shared/travel.js";

function vehicle(color: number, bus = false) {
  const group = new T.Group(),
    n = bus ? 3.1 : 1.8;
  function box(
    tint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.045,
  ) {
    const m = new T.Mesh(
      new RoundedBoxGeometry(w, h, d, 1, r),
      new T.MeshStandardMaterial({ color: tint }),
    );
    m.position.set(x, y, z);
    group.add(m);
  }
  const glass = 0x254651,
    cream = 0xffe6ae;
  box(color, 0, 0.68, 0, n * 2, 0.86, 1.68, 0.18);
  box(
    bus ? cream : color,
    bus ? 0 : -0.19,
    bus ? 1.67 : 1.15,
    0,
    bus ? 6.15 : 2.22,
    bus ? 1.62 : 0.9,
    1.57,
    0.22,
  );
  for (const s of [-1, 1]) {
    for (let j = 0; j < (bus ? 5 : 2); j++)
      box(
        glass,
        (bus ? -2.34 : -0.7) + j * (bus ? 1.16 : 1),
        bus ? 1.75 : 1.25,
        s * 0.776,
        bus ? 1 : 0.91,
        bus ? 0.91 : 0.48,
        0.06,
      );
    for (const k of [-1, 1]) {
      const wheel = new T.Mesh(
        new T.CylinderGeometry(0.36, 0.36, 0.22, 14),
        new T.MeshStandardMaterial({ color: 0x283138 }),
      );
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(k * (n - 0.72), 0.37, s * 0.8);
      group.add(wheel);
      box(0xc3ba9e, k * (n - 0.72), 0.37, s * 0.916, 0.31, 0.31, 0.035, 0.1);
    }
    box(0xfff0b2, n, 0.69, s * 0.54, 0.08, 0.21, 0.34);
    box(0xb53a2c, -n, 0.69, s * 0.54, 0.08, 0.22, 0.29);
    box(
      glass,
      bus ? s * 3.065 : s * 1.1 - 0.19,
      bus ? 1.74 : 1.24,
      0,
      0.07,
      bus ? 1.04 : 0.46,
      1.32,
    );
  }
  box(0x3c5355, n, 0.49, 0, 0.07, 0.13, 0.65);
  if (bus) box(color, 0, 2.48, 0, 5.97, 0.13, 1.5);
  batchPaint(group, false);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(n * 2, 1.7),
    new T.MeshBasicMaterial({
      color: 0x282723,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);
  return group;
}
export function traffic(root: T.Group, parked: boolean) {
  const bus = vehicle(0xe6913c, true),
    blue = vehicle(0x5ca7bf),
    red = vehicle(0xd85c41);
  root.add(bus, blue, red);
  if (parked) {
    const own = vehicle(0x29ac92);
    own.position.set(parking, 0.04, -5.45);
    root.add(own);
  }
  return (now: number) => {
    const t = (now % 18000) / 1000;
    bus.position.set(
      t < 5 ? stop : t < 15 ? stop + (t - 5) * 8 : stop - 8 * (18 - t),
      0,
      -1.36,
    );
    for (const [i, car] of [blue, red].entries()) {
      car.position.set(64 - ((now * 0.006 + i * 51) % 102), 0, 1.4);
      car.rotation.y = Math.PI;
    }
  };
}
