import * as T from "three";
import { hero } from "./hero.js";
import { spawn } from "../shared/layout.js";
import { gear } from "../shared/gear.js";
import type { Neighbor } from "../shared/building.js";

type Visitor = Neighbor & { stride?: number; heading?: number };
export function visitors(
  scene: T.Object3D,
  draw: () => void,
  clock = Date.now,
) {
  function make() {
    const group = new T.Group();
    scene.add(group);
    const canvas = document.createElement("canvas");
    canvas.width = 384;
    canvas.height = 80;
    const ctx = canvas.getContext("2d")!,
      map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const tag = new T.Sprite(
      new T.SpriteMaterial({ map, depthTest: false, depthWrite: false }),
    );
    group.add(tag);
    tag.scale.set(1.92, 0.4, 1);
    tag.renderOrder = 8;
    let pose!: (
      depth: number,
      stride: number,
      heading: number,
      at?: { x: number; z: number },
    ) => void;
    const move = hero(
      group,
      (x, z) => {
        tag.position.set(x, 2.16, z);
        draw();
      },
      () => {},
      (fn) => (pose = fn),
    );
    let prior: Visitor | undefined;
    let label = "",
      last = "",
      fresh = true;
    return {
      update(n: Visitor) {
        if (prior === n) return;
        prior = n;
        const signature = JSON.stringify(n);
        if (signature === last) return;
        last = signature;
        if (label !== n.name) {
          label = n.name;
          ctx.fillStyle = n.id < 0 ? "#764a30" : "#244742";
          ctx.fillRect(0, 0, 384, 80);
          ctx.fillStyle = "#fff2cd";
          ctx.font = "bold 47px system-ui";
          ctx.textAlign = "center";
          ctx.fillText(n.name, 192, 56, 350);
          map.needsUpdate = true;
        }
        move(
          {
            ...spawn,
            x: n.x,
            z: n.z,
            wave: n.wave,
            path: [{ x: n.x, z: n.z }],
            gear: { ...gear(spawn), left: "", right: "", look: n.look },
          },
          fresh || n.id < 0,
          clock(),
          n.working,
        );
        if (n.id < 0) pose(0, n.stride ?? 0, n.heading ?? 0, n);
        fresh = false;
      },
      dispose() {
        move(spawn, true);
        group.removeFromParent();
        draw();
        map.dispose();
        tag.material.dispose();
        group.traverse((m) => {
          if (m instanceof T.Mesh) {
            m.material.dispose();
            m.geometry.dispose();
          }
        });
      },
    };
  }
  const active = new Map<number, ReturnType<typeof make>>();
  return (list: Visitor[]) => {
    const present = new Set(list.map((n) => n.id));
    for (const [id, v] of active)
      if (!present.has(id)) {
        v.dispose();
        active.delete(id);
      }
    for (const n of list) {
      if (!active.has(n.id)) active.set(n.id, make());
      active.get(n.id)!.update(n);
    }
  };
}
