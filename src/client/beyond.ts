import * as T from "three";
import { hall } from "./hall.js";
import { visitors } from "./neighbors.js";
import { ahead, type Neighbor } from "../shared/building.js";
import type { Player } from "../shared/layout.js";

// One warm landing, rendered only when its contents change. Use the main WebGL context.
export function beyond(renderer: T.WebGLRenderer, draw: () => void) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-6.4, 6.4, 2.7, -2.7, 0.1, 60);
  camera.position.set(0, 9, 14);
  camera.lookAt(0, 1, 0);
  scene.add(new T.HemisphereLight(0xfff6e6, 0xd0b29f, 2.1));
  const sun = new T.DirectionalLight(0xffedd1, 1.7);
  sun.position.set(-4, 8, 4);
  scene.add(sun);
  let dirty = false,
    key = "",
    warm: ReturnType<typeof hall> | undefined;
  const people = visitors(scene, () => {
    dirty = true;
    draw();
  });
  function clear() {
    people([]);
    warm?.dispose();
    warm = undefined;
    key = "";
    dirty = false;
  }
  return {
    prepare(p?: Player) {
      const floor = ahead(p);
      if (!floor || !p?.unit) {
        if (warm) clear();
        return;
      }
      if (key === p.unit + "/" + floor) return;
      clear();
      key = p.unit + "/" + floor;
      warm = hall(p.unit, floor);
      scene.add(warm.root);
      dirty = true;
      draw();
    },
    take(unit: number, floor: number) {
      if (!warm || key !== unit + "/" + floor) return hall(unit, floor);
      const result = warm;
      warm = undefined;
      clear();
      return result;
    },
    people(list: Neighbor[]) {
      if (warm) people(list);
    },
    paint() {
      if (!dirty || !warm) return;
      const target =
        document.querySelector<HTMLCanvasElement>(".beyond canvas");
      if (!target) {
        draw();
        return;
      }
      const src = renderer.domElement,
        scale = renderer.getPixelRatio();
      const width = Math.min(
          768,
          src.width,
          Math.floor((src.height * 64) / 27),
        ),
        height = Math.round((width * 27) / 64);
      renderer.setViewport(0, 0, width / scale, height / scale);
      renderer.setScissor(0, 0, width / scale, height / scale);
      renderer.setScissorTest(true);
      renderer.render(scene, camera);
      target
        .getContext("2d")
        ?.drawImage(
          src,
          0,
          src.height - height,
          width,
          height,
          0,
          0,
          target.width,
          target.height,
        );
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, src.width / scale, src.height / scale);
      dirty = false;
      return true;
    },
  };
}
