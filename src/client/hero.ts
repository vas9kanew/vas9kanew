import { batchPaint } from "./batch.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { gear, type Gear } from "../shared/gear.js";
import { sleepDuration } from "../shared/life.js";
import * as T from "three";
import { spawn, type Player } from "../shared/layout.js";
export function hero(
  scene: T.Object3D,
  draw: (x: number, z: number) => void,
  arrived: (ready: boolean) => void,
  register?: (
    pose: (
      depth: number,
      stride: number,
      heading: number,
      at?: { x: number; z: number },
    ) => void,
  ) => void,
  faceCamera?: () => number,
) {
  const root = new T.Group();
  scene.add(root);
  const figure = new T.Group();
  root.add(figure);
  const legs: T.Group[] = [],
    arms: T.Group[] = [],
    elbows: T.Group[] = [];
  const motion = new T.Group();
  for (const sign of [-1, 1]) {
    const arc = new T.Mesh(
      new T.TorusGeometry(0.23, 0.022, 5, 12, 0.94),
      new T.MeshBasicMaterial({ color: 0xffda72, depthTest: false }),
    );
    arc.rotation.z = sign > 0 ? -0.47 : Math.PI - 0.47;
    arc.position.x = 0.06 * sign;
    arc.renderOrder = 7;
    motion.add(arc);
  }
  root.add(motion);
  motion.visible = false;
  register?.((depth, stride, heading, at) => {
    root.position.set(at?.x ?? 0, 0, at?.z ?? -1 - depth * 0.94);
    root.rotation.y = heading;
    legs.forEach((m, i) => {
      m.position.z = (i ? -1 : 1) * stride * 0.14;
      m.position.y = 0.35 + Math.abs(stride) * 0.04;
      arms[i].position.z = -m.position.z;
    });
  });
  let appearance = "";
  function dress(g: Gear) {
    const l = g.look;
    const signature = JSON.stringify([l, g.left, g.right]);
    if (signature === appearance) return;
    appearance = signature;
    figure.traverse((m) => {
      if (m instanceof T.Mesh) {
        m.geometry.dispose();
        m.material.dispose();
      }
    });
    figure.clear();
    legs.length = arms.length = elbows.length = 0;
    function part(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: number,
      geometry: T.BufferGeometry = new T.SphereGeometry(1, 16, 12),
    ) {
      const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color }));
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, d);
      mesh.castShadow = false;
      figure.add(mesh);
      return mesh;
    }
    const skin = [0xffc18d, 0xd8935f, 0xad6543, 0x75402f][l.skin];
    const hair = [0x532c22, 0xf7bd56, 0x271f2a, 0xa44127][l.hair];
    const top = [0xcc5026, 0x168784, 0x7552bf, 0x234354, 0xffefd0][l.top];
    const bottom = [0x254368, 0xbc8849, 0x385748][l.bottom];
    const ink = 0x362333,
      cream = 0xffedce;
    function block(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: number,
    ) {
      return part(x, y, z, w, h, d, color, new T.BoxGeometry(2, 2, 2));
    }
    part(0, 0.805, 0, 0.25, 0.34, 0.193, top);
    part(0, 0.59, 0, 0.226, 0.12, 0.169, bottom);
    part(0, 1.018, 0, 0.21, 0.065, 0.185, l.top === 3 ? 0xdb994b : cream);
    if (l.top === 3) {
      block(0, 0.831, 0.186, 0.011, 0.142, 0.009, 0xf7c078);
      block(0.104, 0.889, 0.178, 0.042, 0.024, 0.01, 0xd4853e);
    }
    if (l.top === 4)
      for (const y of [0.74, 0.825, 0.91])
        part(0, y, 0, 0.252, 0.023, 0.195, 0x265c83);
    const face = part(0, 1.29, 0, 0.313, 0.314, 0.288, skin);
    if (l.face === 1) face.scale.x = 0.331;
    part(0, 1.485, -0.055, 0.35, 0.236, 0.329, hair);
    for (let i = -3; i <= 3; i++) {
      const curls = l.hair === 2;
      part(
        i * 0.084,
        1.517 + 0.022 * Math.sin(i + 2),
        0.202 - i * i * 0.011,
        curls ? 0.114 : 0.105,
        curls ? 0.116 : 0.075,
        0.102,
        hair,
      ).rotation.z = i * 0.15 + 0.28;
    }
    if (l.hair === 3 && !l.hat) part(0, 1.7, -0.17, 0.17, 0.155, 0.16, hair);
    if (l.hat) {
      const c = [0, 0x266880, 0xb43739, 0xe0a044][l.hat];
      part(0, 1.605, -0.015, 0.37, 0.199, 0.365, c);
      part(
        0,
        1.55,
        l.hat === 1 ? 0.24 : 0,
        l.hat === 3 ? 0.46 : 0.38,
        l.hat === 2 ? 0.088 : 0.033,
        l.hat === 3 ? 0.45 : 0.37,
        c,
      );
      if (l.hat === 2) part(0, 1.81, -0.015, 0.082, 0.08, 0.08, cream);
    }
    part(0, 1.227, 0.289, 0.03, 0.023, 0.025, skin);
    for (let j = -3; j <= 3; j++)
      part(
        j * 0.019,
        1.157 + j * j * (l.face === 1 ? 0.004 : 0.002),
        0.261,
        0.014,
        0.009,
        0.009,
        ink,
      );
    for (const sign of [-1, 1]) {
      part(sign * 0.302, 1.255, 0, 0.052, 0.074, 0.061, skin);
      part(sign * 0.121, 1.285, 0.267, 0.041, 0.058, 0.025, ink);
      part(sign * 0.121 - 0.011, 1.308, 0.289, 0.013, 0.014, 0.007, 0xffffff);
      part(sign * 0.127, 1.375, 0.25, 0.061, 0.014, 0.014, hair).rotation.z =
        -sign * 0.11;
      part(sign * 0.171, 1.208, 0.232, 0.048, 0.021, 0.012, 0xdf795b);
      if (l.face === 0)
        for (let i = 0; i < 3; i++)
          part(
            sign * (0.145 + i * 0.023),
            1.216 + 0.014 * (i % 2),
            0.254 - i * 0.014,
            0.007,
            0.007,
            0.007,
            0x87422a,
          );
      if (l.face === 2) {
        const rim = new T.Mesh(
          new T.TorusGeometry(0.093, 0.01, 6, 24),
          new T.MeshStandardMaterial({ color: ink }),
        );
        rim.position.set(sign * 0.121, 1.283, 0.293);
        figure.add(rim);
        block(0, 1.29, 0.294, 0.03, 0.008, 0.008, ink);
      }
      const leg = new T.Group();
      leg.position.set(sign * 0.116, 0.355, 0);
      figure.add(leg);
      leg.attach(part(sign * 0.116, 0.355, 0, 0.109, 0.287, 0.12, bottom));
      legs.push(leg);
      if (l.bottom === 2)
        leg.attach(block(sign * 0.204, 0.41, 0, 0.028, 0.061, 0.071, 0x57755e));
      leg.attach(
        part(
          sign * 0.116,
          0.12,
          0.052,
          0.123,
          0.096,
          0.166,
          l.top === 3 ? 0x7b412b : ink,
        ),
      );
      leg.attach(part(sign * 0.116, 0.074, 0.052, 0.126, 0.047, 0.17, cream));
      batchPaint(leg, false);
      const shoulder = new T.Group();
      shoulder.position.set(sign * 0.255, 0.986, 0);
      shoulder.name = sign < 0 ? "rightShoulder" : "leftShoulder";
      figure.add(shoulder);
      arms.push(shoulder);
      shoulder.attach(part(sign * 0.278, 0.904, 0, 0.098, 0.147, 0.102, top));
      const arm = new T.Group();
      arm.position.set(sign * 0.025, -0.18, 0);
      shoulder.add(arm);
      elbows.push(arm);
      arm.attach(part(sign * 0.28, 0.757, 0, 0.09, 0.119, 0.098, top));
      arm.attach(
        part(
          sign * 0.28,
          0.667,
          0,
          0.093,
          0.046,
          0.102,
          l.top === 3 ? 0xe1a254 : cream,
        ),
      );
      arm.attach(part(sign * 0.28, 0.589, 0, 0.084, 0.095, 0.084, skin));
      batchPaint(arm, false);
      const fingers = arm.children.length;
      const held = sign === 1 ? g.left : g.right;
      if (held === "book") {
        arm.attach(
          block(sign * 0.32, 0.61, 0.092, 0.09, 0.123, 0.03, 0x1a7366),
        );
        arm.attach(
          block(sign * 0.32, 0.61, 0.125, 0.065, 0.03, 0.005, 0xfbd471),
        );
      }
      if (held === "flask") {
        arm.attach(
          part(sign * 0.32, 0.624, 0.082, 0.065, 0.136, 0.065, 0x69b9c6),
        );
        arm.attach(
          block(sign * 0.32, 0.757, 0.082, 0.038, 0.024, 0.038, 0xe49d4c),
        );
      }
      for (const item of arm.children.slice(fingers)) item.userData.held = true;
    }
    // Bake the static face and outfit into one draw call. Limbs still animate.
    const parts: T.BufferGeometry[] = [];
    for (const child of [...figure.children]) {
      if (!(child instanceof T.Mesh)) continue;
      child.updateMatrix();
      const geometry = child.geometry as T.BufferGeometry;
      geometry.applyMatrix4(child.matrix);
      const colors = new T.BufferAttribute(
        new Float32Array(3 * geometry.attributes.position.count),
        3,
      );
      const { r, g, b } = child.material.color;
      for (let i = 0; i < colors.count; i++) colors.setXYZ(i, r, g, b);
      geometry.setAttribute("color", colors);
      parts.push(geometry);
      child.material.dispose();
      figure.remove(child);
    }
    const merged = mergeGeometries(parts);
    figure.add(
      new T.Mesh(merged, new T.MeshStandardMaterial({ vertexColors: true })),
    );
    for (const geom of parts) geom.dispose();
  }
  const shadow = new T.Mesh(
    new T.SphereGeometry(1, 16, 8),
    new T.MeshStandardMaterial({ color: 0x361c19 }),
  );
  shadow.position.y = 0.036;
  shadow.scale.set(0.38, 0.009, 0.23);
  root.add(shadow);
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
  let activeJob = 0;
  function workPose(
    pose: import("../shared/work.js").WorkPose | undefined,
    now: number,
  ) {
    if (activeJob === (pose?.started ?? 0)) return;
    if (activeJob) {
      cancelAnimationFrame(gesture);
      for (const joint of [...arms, ...elbows]) joint.rotation.set(0, 0, 0);
      figure.rotation.y = 0;
      for (const arm of elbows)
        for (const item of arm.children)
          if (item.userData.held) item.visible = true;
    }
    activeJob = pose?.started ?? 0;
    if (!pose || pose.ends <= now) return;
    const { started, ends, role } = pose;
    const epoch = now - performance.now();
    const reduced =
      typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    let previous = -Infinity;
    function reach(time: number) {
      const at = epoch + time;
      if (at < ends) gesture = requestAnimationFrame(reach);
      if (at < ends && time - previous < 50) return;
      previous = time;
      const amount =
        T.MathUtils.smoothstep(at - started, 0, 400) *
        (1 - T.MathUtils.smoothstep(at, ends - 400, ends));
      const cycle = reduced
        ? 0
        : Math.sin((at - started) * (role === "pack" ? 0.004 : 0.007));
      figure.rotation.y = amount * (Math.PI - root.rotation.y + cycle * 0.22);
      arms.forEach((arm, i) => {
        const side = i ? 1 : -1;
        const lift =
          role === "pack" ? 0.77 + 0.22 * cycle : i ? 0.58 : 0.8 + 0.32 * cycle;
        arm.rotation.x = -lift * amount;
        arm.rotation.z = -side * amount * 0.19;
        elbows[i].rotation.x = -amount * (1.15 - lift * 0.63);
        for (const item of elbows[i].children)
          if (item.userData.held) item.visible = amount < 0.1;
      });
      draw(root.position.x, root.position.z);
    }
    gesture = requestAnimationFrame(reach);
  }
  let last = "",
    lastWave = 0,
    gesture = 0;
  const hand = new T.Vector3();
  function greet(wave: number, now: number, g: Gear) {
    if (wave === lastWave) return;
    lastWave = wave;
    cancelAnimationFrame(gesture);
    motion.visible = false;
    for (const joint of [...arms, ...elbows]) joint.rotation.set(0, 0, 0);
    figure.rotation.y = 0;
    for (const arm of elbows)
      for (const item of arm.children)
        if (item.userData.held) item.visible = true;
    if (!wave || now - wave >= 2400) return;
    const index = g.right && !g.left ? 1 : 0,
      sign = index ? 1 : -1;
    const start = performance.now() - Math.max(0, now - wave);
    const reduced =
      typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    function animate(time: number) {
      const t = time - start,
        amount =
          T.MathUtils.smoothstep(t, 0, 310) *
          (1 - T.MathUtils.smoothstep(t, 2010, 2400));
      const swing = reduced ? 0 : Math.sin((t - 310) * 0.012);
      const shoulder = arms[index],
        elbow = elbows[index];
      if (faceCamera) {
        const angle = faceCamera() - root.rotation.y;
        figure.rotation.y =
          amount * Math.atan2(Math.sin(angle), Math.cos(angle));
      }
      for (const item of elbow.children)
        if (item.userData.held) item.visible = amount < 0.14;
      shoulder.rotation.z = sign * amount * (1.91 + swing * 0.14);
      shoulder.rotation.x = amount * 0.32;
      elbow.rotation.z = sign * amount * (0.57 + swing * 0.57);
      motion.visible = amount > 0.78;
      if (motion.visible) {
        elbow.localToWorld(hand.set(0, -0.24, 0));
        motion.position.copy(root.worldToLocal(hand));
      }
      draw(root.position.x, root.position.z);
      if (t < 2400) gesture = requestAnimationFrame(animate);
    }
    gesture = requestAnimationFrame(animate);
  }
  return (
    p: Player = spawn,
    teleport = false,
    serverNow = Date.now(),
    working: import("../shared/work.js").WorkPose | undefined = p.shift,
  ) => {
    const equipment = gear(p);
    dress(equipment);
    greet(working ? 0 : (p.wave ?? 0), serverNow, equipment);
    workPose(working, serverNow);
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
