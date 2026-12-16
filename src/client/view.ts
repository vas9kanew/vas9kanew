import {
  commutePose,
  type CommutePose,
  candidates,
  commute,
} from "../shared/team.js";
import { outsideResident, crowd as residents } from "../shared/residents.js";
import { street } from "./street.js";
import { onStreet, roadNumber } from "../shared/street.js";
import { isStudio } from "../shared/houses.js";
import { building } from "./beyond.js";
import { rideMs } from "../shared/building.js";
import { hall } from "./hall.js";
import { visitors } from "./neighbors.js";
import { detached } from "../shared/houses.js";
import {
  residence,
  doorPositions,
  radius,
  doorstep,
} from "../shared/building.js";
import { flat, contains } from "../shared/flat.js";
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
  intro = true,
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
  ].map(([fog, key, power, up, down, ambient, a, b, c], i) => ({
    haze: new T.Color(fog),
    sunColor: new T.Color(key),
    power,
    skyColor: new T.Color(up),
    ground: new T.Color(down),
    ambient,
    offset: new T.Vector3(a, b, c),
    windows: new T.Color([0x8f9391, 0x687f92, 0xffd896, 0xffb55e][i]),
  }));
  const fog = new T.Fog(0xcbd6d6, 36, 84);
  scene.background = fog.color;
  scene.fog = fog;
  const offset = new T.Vector3(),
    windows = new T.Color();
  let phase = -1,
    fadeStart = 0;
  function time(i: number) {
    if (phase === i) return;
    const initial = phase < 0;
    phase = i;
    fadeStart = performance.now();
    if (initial) illuminate(1);
    draw();
  }
  function illuminate(t: number) {
    const target = times[phase];
    fog.color.lerp(target.haze, t);
    sun.color.lerp(target.sunColor, t);
    sun.intensity = T.MathUtils.lerp(sun.intensity, target.power, t);
    offset.lerp(target.offset, t);
    sun.position.copy(sun.target.position).add(offset);
    sky.color.lerp(target.skyColor, t);
    sky.groundColor.lerp(target.ground, t);
    sky.intensity = T.MathUtils.lerp(sky.intensity, target.ambient, t);
    windows.lerp(target.windows, t);
    model?.skyline(windows);
    renderer.shadowMap.needsUpdate = true;
    if (t === 1) fadeStart = 0;
  }
  renderer.shadowMap.autoUpdate = false;
  let trial: { eye: T.Vector3; target: T.Vector3 } | undefined;
  let previous = 0;
  let current: Player = { ...spawn, x: 0, z: 0, plan: 0 };
  let signature = "";
  let id = -1,
    model: ReturnType<typeof apartment> | ReturnType<typeof hall>,
    frame = 0,
    overview = true,
    on = true,
    x = 0,
    z = 0;
  const block = building(scene);
  let outside: ReturnType<typeof street> | undefined;
  let layers: ReturnType<typeof block.mount>;
  const localEye = new T.Camera();
  let glide:
    | {
        start: number;
        from: T.Vector3;
        to: T.Vector3;
        before: T.Vector3;
        after: T.Vector3;
      }
    | undefined;
  let crossing = false,
    positioning = false,
    moving = false;
  const steps: Intent[] = [];
  function settle(ok: boolean) {
    if (positioning) return;
    moving = !ok;
    if (ok && crossing) crossing = false;
    if (ok && steps.length) {
      const next = steps.shift()!;
      window.setTimeout(() => activate(next), 30);
    }
    arrived(ok);
  }
  function travel(
    point: { x: number; z: number },
    action: Intent,
    dest?: { x: number; z: number },
  ) {
    steps.length = 0;
    if (Math.hypot(current.x - point.x, current.z - point.z) > 0.01)
      steps.push({ type: "walk", ...point });
    steps.push(action);
    if (dest) steps.push({ type: "walk", ...dest });
    activate(steps.shift()!);
  }
  let pose: (depth: number, stride: number, heading: number) => void;

  let journey:
    | { start: number; old: ReturnType<typeof hall>; direction: number }
    | undefined;
  function ride(now: number) {
    if (!journey || !("open" in model)) return;
    const { old, start, direction } = journey;
    const t = Math.max(0, (now - start) / rideMs),
      ease = (a: number, b: number) => T.MathUtils.smoothstep(t, a, b);
    const entry = ease(0.13, 0.31),
      exit = ease(0.69, 0.87);
    old.open(ease(0, 0.13) - ease(0.31, 0.43));
    model.open(ease(0.57, 0.69) - ease(0.87, 1));
    const lift = ease(0.41, 0.59);
    old.root.visible = lift < 1;
    model.root.visible = lift > 0;
    old.root.position.y = -direction * lift * 8;
    model.root.position.y = direction * (1 - lift) * 8;
    old.pool.visible = lift === 0;
    model.pool.visible = lift === 1;
    old.fill.visible = lift < 0.5;
    model.fill.visible = lift >= 0.5;
    const home = residence(current).floor;
    const owner =
      home === old.floor ? old : home === model.floor ? model : null;
    layers.room.root.visible = !!owner?.root.visible;
    layers.room.root.position.y = owner?.root.position.y ?? 0;
    pose(
      entry - exit,
      Math.sin((entry + exit) * Math.PI * 4),
      Math.PI * (1 - ease(0.4, 0.6)),
    );
    actor.visible = t < 0.41 || t > 0.59;
    crowd.visible = t > 0.61;
    const zoom = ease(0, 0.18) - ease(0.82, 1);
    camera.zoom = 1 + zoom * 0.49;
    camera.updateProjectionMatrix();
    if (t >= 1) {
      old.root.visible = false;
      old.root.position.y = 0;
      old.fill.visible = true;
      old.pool.visible = true;
      journey = undefined;
      block.trim();

      controls.enabled = true;
      arrived(true);
      renderer.shadowMap.needsUpdate = true;
    } else draw();
  }
  let reveal = 0;
  function frameStudio(t: number) {
    const dist = Math.max(16.1, 10.08 / camera.aspect + 2.45) * (1 + 0.09 * t);
    controls.target.set(-0.13, 0.68, camera.aspect > 0.9 ? 2.15 : 1.56);
    controls.maxDistance = dist * 2;
    camera.position
      .copy(controls.target)
      .add(
        new T.Vector3(0.13 + 0.14 * t, 0.81 + 0.09 * t, 0.65)
          .normalize()
          .multiplyScalar(dist),
      );
    controls.update();
  }
  controls.addEventListener("start", () => {
    reveal = 0;
    glide = undefined;
  });
  function draw() {
    if (!frame)
      frame = requestAnimationFrame((now) => {
        frame = 0;
        if (glide) {
          const t = T.MathUtils.smoothstep(now - glide.start, 0, 780);
          camera.position.lerpVectors(glide.from, glide.to, t);
          controls.target.lerpVectors(glide.before, glide.after, t);
          controls.update();
          if (t >= 1) glide = undefined;
          else draw();
        }
        if (reveal) {
          const t = 1 - T.MathUtils.smoothstep(now - reveal, 0, 1900);
          frameStudio(t);
          if (!t) reveal = 0;
          else draw();
        }
        if (fadeStart) {
          // Interpolate the remaining distance along a smoothstep curve.
          const progress = (ms: number) =>
            T.MathUtils.smoothstep(ms - fadeStart, 0, 4000);
          const before = progress(previous),
            after = progress(now);
          illuminate(after === 1 ? 1 : (after - before) / (1 - before));
          if (fadeStart) draw();
        }
        previous = now;
        if (model) {
          if (!outside) {
            if (model.fadeLamps(now)) draw();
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
          }
          if (scene.fog instanceof T.Fog) {
            scene.fog.near = camera.position.distanceTo(controls.target) + 12;
            scene.fog.far = scene.fog.near + 50;
          }
          ride(now);
          if (!current.hall) layers.landing?.cut(camera, [], true);
          else if (layers.room.root.visible) {
            const origin = layers.room.root.position;
            localEye.position.copy(camera.position).sub(origin);
            layers.room.slide(x - origin.x, z - origin.z);
            layers.room.cut(localEye, [
              controls.target.clone().sub(origin),
              new T.Vector3(x, 0.7, z).sub(origin),
            ]);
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
  const actor = new T.Group(),
    crowd = new T.Group();
  scene.add(actor, crowd);
  let epoch = Date.now() - performance.now(),
    localTimer = 0;
  const clock = () => epoch + performance.now();
  const visitorsHere = visitors(crowd, draw, clock),
    locals = visitors(crowd, draw, clock);
  let others: import("../shared/building.js").Neighbor[] = [];
  function updateLocals() {
    if (!outside) return;
    if (document.hidden) return;
    const now = clock(),
      lang = document.documentElement.lang === "ru" ? 0 : 1;
    let moving = false;
    const list = residents(roadNumber(current), now)
      .filter((n) => outsideResident(n) && Math.abs(n.x - x) < 32)
      .map((n) => {
        moving ||= n.activity === "walk";
        let wave = 0;
        for (const person of [current, ...others]) {
          const reply = (person.wave ?? 0) + 440;
          if (person.reply === n.id && now >= reply && now - reply < 2400)
            wave = Math.max(wave, reply);
        }
        return {
          id: n.id,
          name: n.name[lang],
          look: n.look,
          x: n.x,
          z: n.z,
          stride: n.stride,
          heading: wave ? 0 : n.heading,
          wave,
        };
      });
    function companion(id: number, d?: CommutePose) {
      if (!d || now < d.started - commute || now >= d.ends + commute) return;
      const returning = now >= d.ends,
        walking = returning || now < d.started;
      const progress = returning
        ? 1 - (now - d.ends) / commute
        : Math.min(1, 1 - (d.started - now) / commute);
      const target = -5.2 + ((id % 3) - 1) * 0.65,
        dir = Math.sign(target - d.gate) * (returning ? -1 : 1);
      const at = d.gate + (target - d.gate) * progress;
      if (Math.abs(at - x) > 32) return;
      moving ||= walking;
      list.push({
        id: -100 - id,
        name: d.name,
        look: candidates[d.look],
        x: at,
        z: -3.1 + (id % 2) * 0.48,
        heading: walking ? (dir * Math.PI) / 2 : Math.PI,
        stride: walking ? Math.sin(now / 90) : 0,
        wave: 0,
      });
    }
    companion(
      current.unit ?? 0,
      commutePose(current.member, roadNumber(current), now),
    );
    for (const n of others) companion(n.id, n.companion);
    locals(list);
    outside.drive(now);
    draw();
    localTimer = window.setTimeout(updateLocals, moving ? 42 : 66);
  }
  document.addEventListener("visibilitychange", () => {
    clearTimeout(localTimer);
    if (!document.hidden && outside) updateLocals();
  });
  function hallwayTarget(a: number) {
    if (radius(current.plan) > 6) return a;
    return overview
      ? T.MathUtils.clamp(a, -3.35, 3.35) *
          T.MathUtils.clamp((1.65 - camera.aspect) * 1.55, 0, 1)
      : a;
  }
  const person = hero(
    actor,
    (a, b) => {
      x = a;
      z = b;
      if (glide || crossing) {
        draw();
        return;
      }
      if (outside) {
        focus(a, b - 1, 1);
        if (Math.abs(sun.target.position.x - a) > 5) {
          sun.target.position.x = a;
          sun.position.copy(sun.target.position).add(offset);
          renderer.shadowMap.needsUpdate = true;
        }
      } else if (current.hall)
        focus(hallwayTarget(a), overview ? -0.18 : b, 0.88);
      else if (!trial && !overview) focus(x, z, 0.66);
      draw();
    },
    settle,
    (fn) => (pose = fn),
    () => Math.atan2(camera.position.x - x, camera.position.z - z),
  );
  function reset() {
    reveal = 0;
    if (!model) return;
    controls.minPolarAngle = outside ? 0.18 : 0.08;
    controls.maxPolarAngle = outside ? 1.14 : 1.39;
    if (outside) {
      controls.target.set(x, 1, z - 1);
      controls.maxDistance = 52;
      camera.position
        .copy(controls.target)
        .add(
          overview
            ? new T.Vector3(6, 15, 19).multiplyScalar(
                Math.min(1.52, Math.max(1, 0.72 / camera.aspect)),
              )
            : new T.Vector3(1.6, 5.1, 7),
        );
      sun.target.position.set(x, 0, 0);
      sun.position.copy(sun.target.position).add(offset);
      renderer.shadowMap.needsUpdate = true;
      controls.update();
      draw();
      return;
    }
    const xs = model.cells.map((c) => c.x),
      zs = model.cells.flatMap((c) => [c.z, c.z - Math.max(c.left, c.right)]);
    const mid = (a: number[]) => (Math.min(...a) + Math.max(...a)) / 2;
    const span = (a: number[]) => Math.max(...a) - Math.min(...a) + 6;
    const center = new T.Vector3(mid(xs), 0, mid(zs));
    sun.target.position.copy(center);
    sun.position.copy(center).add(offset);
    renderer.shadowMap.needsUpdate = true;
    if (current.hall) {
      controls.target.set(hallwayTarget(x), 0.88, overview ? -0.18 : z);
      const dist = overview
        ? Math.max(10, Math.min(17, 16.9 / camera.aspect))
        : 7;
      controls.maxDistance = 40;
      camera.position
        .copy(controls.target)
        .add(new T.Vector3(0, 0.59, 0.81).normalize().multiplyScalar(dist));
      controls.update();
      draw();
      return;
    }
    if (overview) {
      if (isStudio(id)) {
        frameStudio(0);
        draw();
        return;
      }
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
      journey ||
      crossing ||
      moving ||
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
    const hit = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), 0),
      new T.Vector3(),
    );
    if (outside) {
      if (hit) activate({ type: "walk", x: hit.x, z: hit.z });
      return;
    }
    const doors = doorPositions(current.plan),
      span = radius(current.plan);
    if (hit && current.unit) {
      const home = residence(current),
        shift = layers.shift,
        plan = current.plan ?? 0;
      if (
        !current.upstairs &&
        !current.hall &&
        Math.abs(hit.x - shift.x) < span + 0.1 &&
        Math.abs(hit.z - shift.z) < 2.61
      ) {
        return travel(
          doorstep(plan),
          { type: "exit" },
          {
            x: T.MathUtils.clamp(hit.x - shift.x, 0.5 - span, span - 0.5),
            z: T.MathUtils.clamp(hit.z - shift.z, -1.5, 1.5),
          },
        );
      }
      if (current.hall?.floor === home.floor) {
        const dest = { x: hit.x + shift.x, z: hit.z + shift.z };
        if (flat(plan).some((c) => contains(c, dest.x - c.x, dest.z - c.z))) {
          return travel(
            { x: doors[home.door], z: -1 },
            { type: "enter", door: home.door },
            dest,
          );
        }
      }
    }
    if (current.hall && !detached(current.plan) && camera.position.z > -2.25) {
      const pt = ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 0, 1), 1.9),
        new T.Vector3(),
      );
      if (pt && pt.y >= 0 && pt.y < 3) {
        const destination = [...doors, 0].find(
          (a) => Math.abs(a - pt.x) < 0.92,
        );
        if (destination !== undefined && current.unit) {
          const h = residence(current);
          if (h.floor === current.hall.floor && destination === doors[h.door])
            return travel(
              { x: destination, z: -1 },
              { type: "enter", door: h.door },
              doorstep(current.plan ?? 0),
            );
        }
        if (destination !== undefined)
          return activate({ type: "walk", x: destination, z: -1 });
      }
    }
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
    leave() {
      if (!moving && !crossing && !journey && !current.hall)
        travel(doorstep(current.plan ?? 0), { type: "exit" });
    },
    visitorsHere(list: import("../shared/building.js").Neighbor[]) {
      if (current.hall) {
        others = list;
        visitorsHere(list);
      }
    },
    beyond(list: import("../shared/building.js").Neighbor[]) {
      if (!current.hall) visitorsHere(list);
    },
    time,
    preview(room?: number) {
      reveal = 0;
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
      if (serverNow) epoch = serverNow - performance.now();
      if (journey) {
        if (
          p?.hall?.floor === current.hall?.floor &&
          p?.until === current.until
        )
          return;
        ride(journey.start + rideMs + 1);
      }
      if (
        crossing &&
        !!p?.hall === !!current.hall &&
        p?.x === current.x &&
        p?.z === current.z
      )
        return;
      const pass =
        !!model &&
        !onStreet(current) &&
        !onStreet(p) &&
        !!current.hall !== !!p?.hall &&
        current.unit === p?.unit &&
        !!p?.unit;
      const newTrip = p?.trip?.start !== current.trip?.start;
      const next = p?.hall ? -10 - p.hall.floor : (p?.plan ?? 0),
        changed = next !== id;
      const version = [
        p?.visiting,
        p?.car,
        p?.studioUnit,
        JSON.stringify(p?.street),
        p?.upstairs,
        JSON.stringify(p?.lease),
        p?.unit,
        p?.plan,
        JSON.stringify(p?.decor ?? {}),
      ].join();
      if (changed || signature !== version) {
        signature = version;
        if (
          model &&
          "open" in model &&
          current.hall &&
          p?.hall &&
          changed &&
          p.until > (serverNow ?? Date.now()) &&
          !p.path &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          journey = {
            old: model,
            start: performance.now(),
            direction: Math.sign(p.hall.floor - current.hall.floor),
          };
          controls.enabled = false;
        }
        if ((changed && !pass) || p?.visiting !== current.visiting) {
          others = [];
          visitorsHere([]);
        }
        layers = block.mount(p ?? { ...spawn, plan: 0 }, journey?.old.floor);
        if (outside) {
          clearTimeout(localTimer);
          locals([]);
        }
        outside?.dispose();
        outside = undefined;
        if (p && onStreet(p)) {
          outside = street(p);
          scene.add(outside.root);
          localTimer = window.setTimeout(updateLocals, 0);
        }
        model = p?.hall && !outside ? layers.landing! : layers.room;
        crowd.position.copy(layers.landing?.root.position ?? new T.Vector3());
        model.skyline(windows);
        id = next;

        renderer.shadowMap.needsUpdate = true;
      }
      current = p?.plan === undefined ? { ...spawn, x: 0, z: 0, plan: 0 } : p;

      if (!outside) model.apply(current.used ?? {}, on, current.x, current.z);
      draw();
      if (pass && p) {
        reveal = 0;
        glide = undefined;
        const delta = new T.Vector3(
          layers.shift.x,
          0,
          layers.shift.z,
        ).multiplyScalar(p.hall ? -1 : 1);
        const from = camera.position.clone().add(delta),
          before = controls.target.clone().add(delta);
        const start = { x: x + delta.x, z: z + delta.z };
        positioning = true;
        person({ ...p, ...start, until: -1 }, true);
        positioning = false;
        crossing = true;
        const door = doorstep(p.plan ?? 0);
        const threshold = p.hall
          ? { x: door.x - layers.shift.x, z: -2.625 }
          : { x: door.x, z: door.z + 0.5 };
        person({ ...p, path: [threshold, { x: p.x, z: p.z }] }, false);
        const px = x,
          pz = z;
        x = p.x;
        z = p.z;
        reset();
        x = px;
        z = pz;
        glide = {
          start: performance.now(),
          from,
          before,
          to: camera.position.clone(),
          after: controls.target.clone(),
        };
        camera.position.copy(from);
        controls.target.copy(before);
        controls.update();
        draw();
        return;
      }
      person(
        p?.plan === undefined
          ? { ...spawn, x: 0, z: 0, shirt: p?.shirt ?? 0 }
          : p,
        changed || newTrip,
        serverNow,
      );
      if (changed) {
        reset();
        if (journey) arrived(false);
        if (
          intro &&
          isStudio(id) &&
          overview &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          reveal = performance.now();
          intro = false;
        }
      }
    },
  };
}
