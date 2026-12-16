import { things, approach } from "../shared/actions.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { apartment } from "./flat.js";
import { hero } from "./hero.js";
import { spawn, type Player, type Intent } from "../shared/layout.js";
export function view(
  canvas: HTMLCanvasElement,
  activate: (i?: Intent) => void,
  arrived: (ready: boolean) => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(44, 1, 0.1, 150);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = 1.39;
  controls.minDistance = 3;
  controls.maxDistance = 66;
  const sun = new T.DirectionalLight(0xffe5bd, 2.05);
  sun.position.set(-4, 13, 7);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -23,
    right: 23,
    top: 23,
    bottom: -23,
    near: 0.1,
    far: 65,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.026;
  const sky = new T.HemisphereLight();
  scene.add(sun, sun.target, sky);
  const times = [
    [0xffdab0, 0xffc593, 1.85, 0xffedda, 0xc5b2bc, 1.56, -18, 10, 5],
    [0xcbd6d6, 0xffe5bd, 2.05, 0xfff6eb, 0xffd1ca, 1.85, -9, 22, 8],
    [0xe9a58d, 0xff984a, 2.75, 0xffccb6, 0xaa819e, 1.32, 18, 8, 6],
    [0x25385b, 0xb7d6ff, 0.67, 0x96baff, 0x8e83aa, 0.71, 5, 17, -10],
  ];
  let phase = 1;
  function time(i: number) {
    phase = i;
    const [fog, key, power, up, down, ambient, a, b, c] = times[i];
    scene.background = new T.Color(fog);
    scene.fog = new T.Fog(fog, 36, 84);
    sun.color.setHex(key);
    sun.intensity = power;
    sun.position.copy(sun.target.position).add(new T.Vector3(a, b, c));
    sky.color.setHex(up);
    sky.groundColor.setHex(down);
    sky.intensity = ambient;
    model?.skyline(i);
    renderer.shadowMap.needsUpdate = true;
    draw();
  }
  renderer.shadowMap.autoUpdate = false;
  let trial: { eye: T.Vector3; target: T.Vector3 } | undefined;
  scene.background = new T.Color(0xcbd6d6);
  let current: Player = { ...spawn, x: 0, z: 0, plan: 0 };
  let signature = "";
  let id = -1,
    model: ReturnType<typeof apartment>,
    frame = 0,
    overview = true,
    on = true,
    x = 0,
    z = 0;
  function draw() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (model) {
          model.slide(x, z);
          model.cut(camera, [
            controls.target,
            new T.Vector3(x, 0.7, z),
            controls.target
              .clone()
              .setY(0.15)
              .add(
                camera.position
                  .clone()
                  .sub(controls.target)
                  .setY(0)
                  .normalize()
                  .multiplyScalar(1.05),
              ),
          ]);
          if (scene.fog instanceof T.Fog) {
            scene.fog.near = camera.position.distanceTo(controls.target) + 12;
            scene.fog.far = scene.fog.near + 50;
          }
          renderer.render(scene, camera);
        }
      });
  }
  controls.addEventListener("change", draw);
  function focus(a: number, b: number, y: number) {
    const v = new T.Vector3(a, y, b);
    camera.position.add(v.clone().sub(controls.target));
    controls.target.copy(v);
    controls.update();
    draw();
  }
  const person = hero(
    scene,
    (a, b) => {
      x = a;
      z = b;
      if (!trial && !overview) focus(x, z, 0.66);
      draw();
    },
    arrived,
  );
  function reset() {
    if (!model) return;
    const xs = model.cells.map((c) => c.x),
      zs = model.cells.flatMap((c) => [c.z, c.z - Math.max(c.left, c.right)]);
    const mid = (a: number[]) => (Math.min(...a) + Math.max(...a)) / 2;
    const span = (a: number[]) => Math.max(...a) - Math.min(...a) + 6;
    const center = new T.Vector3(mid(xs), 0, mid(zs));
    sun.target.position.copy(center);
    time(phase);
    if (overview) {
      const dist = Math.max(span(xs) / camera.aspect, span(zs)) * 1.65 + 2;
      controls.maxDistance = Math.max(66, dist * 1.2);
      controls.target.copy(center);
      camera.position
        .copy(center)
        .add(new T.Vector3(0.09, 0.87, 0.49).normalize().multiplyScalar(dist));
    } else {
      controls.target.set(x, 0.66, z);
      camera.position.set(x, 5.5, z + 5.15);
    }
    controls.update();
    draw();
  }
  function resize() {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    if (overview) reset();
    draw();
  }
  new ResizeObserver(resize).observe(canvas);
  let start: number[] = [];
  canvas.onpointerdown = (e) => {
    start = e.isPrimary ? [e.clientX, e.clientY] : [];
  };
  canvas.onpointerup = (e) => {
    if (
      trial ||
      !model ||
      !start.length ||
      Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 6
    )
      return;
    const ray = new T.Raycaster(),
      b = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - b.left)) / b.width - 1,
        1 - (2 * (e.clientY - b.top)) / b.height,
      ),
      camera,
    );
    const hits = things(current)
      .map((item) => {
        const { x, z, w, d, kind } = item;
        const h: Record<string, number> = {
          lamp: 1.8,
          fridge: 2,
          chest: 2.2,
          books: 1.6,
          tv: 2,
          desk: 1.7,
          coffee: 0.54,
          tub: 0.6,
          wc: 0.68,
        };
        const local = ray.ray.clone();
        const q = new T.Quaternion().setFromAxisAngle(
          new T.Vector3(0, 1, 0),
          item.angle,
        );
        const center = new T.Vector3(x, 0, z);
        local.origin.sub(center).applyQuaternion(q).add(center);
        local.direction.applyQuaternion(q);
        const pt = local.intersectBox(
          new T.Box3(
            new T.Vector3(x - w / 2, 0, z - d / 2),
            new T.Vector3(x + w / 2, h[kind] ?? 1.06, z + d / 2),
          ),
          new T.Vector3(),
        );
        return { item, dist: pt ? pt.distanceTo(local.origin) : Infinity };
      })
      .sort((a, b) => a.dist - b.dist);
    if (hits[0]?.dist < Infinity) {
      const item = hits[0].item;
      if (item.near) return activate({ type: "use", key: item.key });
      const dest = approach(current, item.key);
      if (dest) activate({ type: "walk", x: dest.x, z: dest.z });
      return;
    }
    const p = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), 0),
      new T.Vector3(),
    );
    if (p) activate({ type: "walk", x: p.x, z: p.z });
  };
  resize();
  return {
    reset,
    time,
    preview(room?: number) {
      if (room === undefined) {
        if (trial) {
          camera.position.copy(trial.eye);
          controls.target.copy(trial.target);
          trial = undefined;
        }
      } else {
        trial = {
          eye: camera.position.clone(),
          target: controls.target.clone(),
        };
        const c = model.cells.find((c) => c.id === room)!;
        const ext = Math.max(c.left, c.right);
        controls.target.set(c.x, 0.5, c.z - ext / 2);
        camera.position.set(c.x, 7.2 + ext, c.z + 5.5);
      }
      controls.update();
      draw();
    },
    toggle() {
      overview = !overview;
      reset();
    },
    quality(high: boolean) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, high ? 1.6 : 1));
      renderer.shadowMap.enabled = high;
      renderer.shadowMap.needsUpdate = true;
      resize();
    },
    light(value: boolean) {
      on = value;

      draw();
    },
    player(p?: Player, serverNow?: number) {
      const next = p?.plan ?? 0,
        changed = next !== id;
      const version = JSON.stringify(p?.decor ?? {});
      if (changed || signature !== version) {
        signature = version;
        model?.dispose();
        model = apartment(next, p?.decor);
        scene.add(model.root);
        model.skyline(phase);
        id = next;

        renderer.shadowMap.needsUpdate = true;
      }
      current = p?.plan === undefined ? { ...spawn, x: 0, z: 0, plan: 0 } : p;
      model.apply(current.used ?? {}, on, current.x, current.z);
      person(
        p?.plan === undefined
          ? { ...spawn, x: 0, z: 0, shirt: p?.shirt ?? 0 }
          : p,
        changed,
        serverNow,
      );
      if (changed) reset();
    },
  };
}
