import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { apartment } from "./flat.js";
import { hero } from "./hero.js";
import { spawn, type Player, type Intent } from "../shared/layout.js";
export function view(
  canvas: HTMLCanvasElement,
  activate: (i?: Intent) => void,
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
  scene.add(sun, sun.target, new T.HemisphereLight(0xfff6eb, 0xffd1ca, 1.85));
  renderer.shadowMap.autoUpdate = false;
  let trial: { eye: T.Vector3; target: T.Vector3 } | undefined;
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
  const person = hero(scene, (a, b) => {
    x = a;
    z = b;
    if (!trial && !overview) focus(x, z, 0.66);
    draw();
  });
  function reset() {
    if (!model) return;
    const xs = model.cells.map((c) => c.x),
      zs = model.cells.map((c) => c.z);
    const mid = (a: number[]) => (Math.min(...a) + Math.max(...a)) / 2;
    const span = (a: number[]) => Math.max(...a) - Math.min(...a) + 6;
    const center = new T.Vector3(mid(xs), 0, mid(zs));
    sun.target.position.copy(center);
    sun.position.copy(center).add(new T.Vector3(-9, 22, 8));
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
    if (ray.intersectObject(model.shade).length) return activate();
    const p = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), 0),
      new T.Vector3(),
    );
    if (p) activate({ type: "walk", x: p.x, z: p.z });
  };
  resize();
  return {
    reset,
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
        controls.target.set(c.x, 0.5, c.z);
        camera.position.set(c.x, 7.2, c.z + 5.5);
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
      model?.light(on);
      draw();
    },
    player(p?: Player) {
      const next = p?.plan ?? 0,
        changed = next !== id;
      const version = JSON.stringify(p?.decor ?? {});
      if (changed || signature !== version) {
        signature = version;
        model?.dispose();
        model = apartment(next, p?.decor);
        scene.add(model.root);
        id = next;
        model.light(on);
        renderer.shadowMap.needsUpdate = true;
      }
      person(
        p?.plan === undefined
          ? { ...spawn, x: 0, z: 0, shirt: p?.shirt ?? 0 }
          : p,
        changed,
      );
      if (changed) reset();
    },
  };
}
