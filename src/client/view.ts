import { hero } from "./hero.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { bedroom } from "./bedroom.js";

export function view(
  canvas: HTMLCanvasElement,
  activate: (intent?: import("../shared/layout.js").Intent) => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  scene.background = new T.Color(0xffe7c0);
  const camera = new T.PerspectiveCamera(42, 1, 0.05, 45);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 4.2;
  controls.maxDistance = 7.8;
  controls.minAzimuthAngle = -0.31;
  controls.maxAzimuthAngle = 0.31;
  controls.minPolarAngle = 0.86;
  controls.maxPolarAngle = 1.58;
  const ambient = new T.HemisphereLight(0xfff4ec, 0xffd5cd, 1.72);
  const sun = new T.DirectionalLight(0xffe0a0, 3.2);
  sun.position.set(-4, 6, -7);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    top: 6,
    bottom: -6,
    left: -6,
    right: 6,
    near: 0.1,
    far: 22,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.00018;
  sun.shadow.radius = 3;
  const fill = new T.DirectionalLight(0xc6dfff, 0.93);
  fill.position.set(1, 4, 5);
  scene.add(ambient, sun, sun.target, fill);
  const { shade, set } = bedroom(scene);
  let frame = 0;
  function draw() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        renderer.render(scene, camera);
      });
  }
  controls.addEventListener("change", draw);
  let heroX = 0;
  function track(x: number) {
    heroX = x;
    if (overview) {
      const center = T.MathUtils.clamp(
        x * (camera.aspect < 1 ? 0.72 : 0.28),
        -2,
        2,
      );
      camera.position.x += center - controls.target.x;
      controls.target.x = center;
      controls.update();
    }
    draw();
  }
  const player = hero(scene, track);
  let overview = true;
  function reset() {
    if (overview) {
      controls.minPolarAngle = 0.86;
      controls.maxDistance = 7.21;
      controls.target.set(0, 0.58, 0);
      camera.position.set(0, 5.14, 5.56);
      controls.update();
      track(heroX);
      return;
    }
    controls.minPolarAngle = 1.17;
    controls.target.set(0, 1.49, 0);
    camera.position.set(0, 2.88, 6.48);
    controls.update();
    draw();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    camera.aspect = w / h;
    camera.fov = Math.min(
      67,
      Math.max(45, 44 * Math.pow(1.65 / camera.aspect, 0.6)),
    );
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    track(heroX);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const ray = new T.Raycaster();
  function hit(e: PointerEvent) {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - b.left) / b.width) * 2 - 1,
        1 - ((e.clientY - b.top) / b.height) * 2,
      ),
      camera,
    );
    return ray.intersectObject(shade).length > 0;
  }
  let start = [0, 0];
  canvas.onpointerdown = (e) => {
    start = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    canvas.style.cursor = hit(e) ? "pointer" : "grab";
  };
  canvas.onpointerup = (e) => {
    if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 6) {
      if (hit(e)) return activate();
      const pos = ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 1, 0), 0),
        new T.Vector3(),
      );
      if (pos) activate({ type: "walk", x: pos.x, z: pos.z });
    }
  };
  function quality(high: boolean) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, high ? 2 : 1));
    renderer.shadowMap.enabled = high;
    renderer.shadowMap.needsUpdate = true;
    sun.intensity = high ? 3.2 : 0.78;
    resize();
  }
  reset();
  return {
    reset,
    player,
    toggle() {
      overview = !overview;
      reset();
    },
    quality,
    light(on: boolean) {
      set(on);
      draw();
    },
  };
}
