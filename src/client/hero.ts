import { sleepDuration } from "../shared/life.js";
import * as T from "three";
import { spawn, type Player } from "../shared/layout.js";
export function hero(
  scene: T.Scene,
  draw: (x: number, z: number) => void,
  arrived: (ready: boolean) => void,
) {
  const root = new T.Group();
  scene.add(root);
  function part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) {
    const mesh = new T.Mesh(
      new T.SphereGeometry(1, 18, 14),
      new T.MeshStandardMaterial({ color }),
    );
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = false;
    root.add(mesh);
    return mesh;
  }
  const skin = 0xffbf86,
    hair = 0x482822;
  const body = part(0, 0.84, 0, 0.26, 0.35, 0.19, 0);
  part(0, 1.27, 0, 0.293, 0.31, 0.276, skin);
  part(0, 1.433, -0.043, 0.323, 0.226, 0.31, hair);
  part(-0.105, 1.46, 0.185, 0.204, 0.11, 0.11, hair).rotation.z = 0.29;
  part(0, 1.205, 0.274, 0.034, 0.03, 0.026, skin);
  const legs: T.Mesh[] = [],
    arms: T.Mesh[] = [];
  for (const s of [-1, 1]) {
    part(s * 0.284, 1.24, 0, 0.047, 0.07, 0.052, skin);
    part(s * 0.109, 1.26, 0.254, 0.026, 0.042, 0.02, 0x221a22);
    part(s * 0.138, 1.19, 0.235, 0.049, 0.022, 0.012, 0xe38762);
    const leg = part(s * 0.115, 0.35, 0, 0.105, 0.292, 0.115, 0x214163);
    legs.push(leg);
    const shoe = part(s * 0.115, 0.117, 0.048, 0.116, 0.098, 0.166, hair);
    leg.attach(shoe);
    const arm = part(s * 0.278, 0.852, 0, 0.093, 0.216, 0.104, 0);
    arms.push(arm);
    arm.attach(part(s * 0.28, 0.62, 0, 0.088, 0.114, 0.085, skin));
  }
  const shadow = part(0, 0.036, 0, 0.38, 0.009, 0.23, 0x361c19);
  shadow.material.transparent = true;
  shadow.material.opacity = 0.35;
  let initialized = false,
    frame = 0;
  const marker = new T.Mesh(
    new T.RingGeometry(0.19, 0.256, 40),
    new T.MeshBasicMaterial({ color: 0xfff2a3 }),
  );
  marker.rotation.x = -Math.PI / 2;
  scene.add(marker);
  marker.visible = false;
  let last = "";
  return (p: Player = spawn, teleport = false, serverNow = Date.now()) => {
    for (const m of [body, ...arms])
      (m.material as T.MeshStandardMaterial).color.setHex(
        [0xcc5026, 0x168784, 0x7552bf][p.shirt],
      );
    const key = [p.plan, p.x, p.z, p.until, p.life?.sleepUntil].join();
    if (key === last && !teleport) {
      draw(root.position.x, root.position.z);
      return;
    }
    last = key;
    marker.visible = false;
    cancelAnimationFrame(frame);
    const bed = p.life?.bed,
      deadline = p.life?.sleepUntil ?? 0;
    if (bed && deadline > serverNow) {
      initialized = true;
      arrived(false);
      const started = performance.now(),
        remaining = deadline - serverNow;
      const heading = -bed.angle;
      const footX = bed.x + Math.sin(heading) * 0.48,
        footZ = bed.z + Math.cos(heading) * 0.48;
      const smooth = (v: number) => {
        const t = T.MathUtils.clamp(v, 0, 1);
        return t * t * (3 - 2 * t);
      };
      for (const [i, leg] of legs.entries()) {
        leg.position.y = 0.35;
        leg.position.z = 0;
        arms[i].position.z = 0;
      }
      shadow.visible = false;
      function rest() {
        const elapsed = performance.now() - started;
        const down = smooth((sleepDuration - remaining + elapsed) / 850);
        const rise = smooth((elapsed - remaining) / 650);
        const blend = down * (1 - rise);
        root.rotation.set(-Math.PI * 0.5 * blend, heading, 0, "YXZ");
        root.position.set(
          T.MathUtils.lerp(p.x, footX, blend),
          1.32 * blend + 0.2 * Math.sin(Math.PI * blend),
          T.MathUtils.lerp(p.z, footZ, blend),
        );
        draw(root.position.x, root.position.z);
        if (rise < 1) frame = requestAnimationFrame(rest);
        else {
          shadow.visible = true;
          arrived(true);
          draw(p.x, p.z);
        }
      }
      rest();
      return;
    }
    root.rotation.x = 0;
    shadow.visible = true;
    if (!initialized || teleport || !p.path?.length) {
      root.position.set(p.x, 0, p.z);
      initialized = true;
      arrived(true);
      draw(p.x, p.z);
      return;
    }
    marker.position.set(p.x, 0.065, p.z);
    marker.visible = true;
    arrived(false);
    const path = p.path?.slice() ?? [];
    function step() {
      const p = path.shift();
      if (!p) {
        arrived(true);
        marker.visible = false;
        draw(root.position.x, root.position.z);
        return;
      }
      const start = root.position.clone(),
        dx = p.x - start.x,
        dz = p.z - start.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.001) {
        step();
        draw(root.position.x, root.position.z);
        return;
      }
      cancelAnimationFrame(frame);
      root.rotation.y = Math.atan2(dx, dz);
      const time = performance.now();
      function tick() {
        const t = Math.min(1, (performance.now() - time) / (distance * 245));
        const swing =
          Math.sin(t * Math.PI * 2 * Math.ceil(distance)) *
          Math.min(1, distance * 2);
        root.position.set(start.x + t * dx, 0, start.z + t * dz);
        legs.forEach((m, i) => {
          m.position.z = (i ? 1 : -1) * swing * 0.137;
          m.position.y = 0.35 + Math.max(0, m.position.z) * 0.42;
          arms[i].position.z = -m.position.z;
        });
        draw(root.position.x, root.position.z);
        if (t < 1) frame = requestAnimationFrame(tick);
        else step();
      }
      tick();
    }
    step();
  };
}
