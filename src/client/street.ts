import * as T from "three";
import { traffic } from "./traffic.js";
import { parking, stop, districtName } from "../shared/travel.js";
import { roadNumber } from "../shared/street.js";
import { model } from "./exterior.js";
import { detached, studio } from "../shared/houses.js";
import { market, workshop, plotX, gate, type Lot } from "../shared/street.js";
import type { Player } from "../shared/layout.js";

// Static props share geometry and per-instance colours. No private rooms on the street.
export function street(p: Player) {
  const root = new T.Group(),
    ru = document.documentElement.lang === "ru";
  const batches = [
    new T.BoxGeometry(),
    new T.IcosahedronGeometry(0.5, 0),
    new T.CylinderGeometry(0.5, 0.5, 1, 10),
    new T.ConeGeometry(0.5, 1, 9),
  ];
  const props = batches.map(() => [] as { matrix: T.Matrix4; color: number }[]);
  const dummy = new T.Object3D();
  function add(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    shape = 0,
    tilt = 0,
  ) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.x = tilt;
    dummy.updateMatrix();
    props[shape].push({ matrix: dummy.matrix.clone(), color });
  }
  function sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    bg: string,
    tilt = 0,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 112);
    ctx.fillStyle = "#fff4d2";
    ctx.textAlign = "center";
    ctx.font = "bold 70px system-ui";
    ctx.fillText(text, 256, 81, 466);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const board = new T.Mesh(
      new T.PlaneGeometry(w, w * 0.22),
      new T.MeshBasicMaterial({ map }),
    );
    board.rotation.x = tilt;
    board.position.set(x, y, z);
    root.add(board);
  }
  const cream = 0xffebc9,
    oak = 0x945735,
    iron = 0x25474c;
  const road = roadNumber(p),
    style = (road - 1) % 3;
  const pine = style === 1,
    quay = style === 2;
  const blue = 0x245379,
    coral = 0xed5038,
    spruce = 0x176055;
  const paving = [0xdfc8a4, 0xc19372, 0xa9c4ca][style];
  const asphalt = [0x69747c, 0x575c59, 0x4c6879][style];
  add([0x82af67, 0x669572, 0xbcc688][style], 8, -0.3, 0, 230, 0.36, 230);
  add(asphalt, 12, -0.08, 0, 110, 0.14, 5.4);
  for (const x of [-27, 51]) {
    add(asphalt, x, -0.085, 12, 5.6, 0.14, 30);
    for (let i = 7; i < 26; i += 3) add(0xffdf97, x, 0, i, 0.09, 0.016, 1.4);
    for (let j = -3; j <= 3; j++)
      add(cream, x + j * 0.72, 0.024, 3.9, 0.38, 0.02, 2.1);
  }
  for (const dir of [-1, 1]) {
    add(iron, stop + dir * 2, 1.5, -5.9, 0.13, 3, 0.13);
    add(cream, stop + dir * 2, 1.6, -5.87, 0.15, 0.12, 0.14);
  }
  if (pine) {
    // Timber shelter with two sloping roof panels and a brass ridge.
    for (const side of [-1, 1]) {
      add(
        spruce,
        stop,
        3.32,
        -5.59 + side * 0.49,
        4.95,
        0.21,
        1.21,
        0,
        side * 0.56,
      );
      add(oak, stop, 3, -5.59 + side, 5, 0.18, 0.14);
      for (let j = -3; j <= 3; j++)
        add(
          0x328074,
          stop + j * 0.69,
          3.43,
          -5.59 + side * 0.49,
          0.07,
          0.06,
          1.17,
          0,
          side * 0.56,
        );
      add(oak, stop + side * 2, 1.48, -5.9, 0.3, 3, 0.3);
    }
    add(0xffbd55, stop, 3.69, -5.59, 5, 0.15, 0.17);
    for (let j = -5; j <= 5; j++)
      add(oak, stop + j * 0.35, 1.34, -6, 0.31, 1.53, 0.13);
    for (const [x, z, h] of [
      [-13.7, -7.5, 7],
      [-11.9, -8, 5],
      [-9.5, -8.4, 8],
      [-8.6, -7.4, 4.6],
    ])
      tree(x, z, h);
  } else if (quay) {
    for (let j = -4; j <= 4; j++)
      add(
        j % 2 ? cream : blue,
        stop + j * 0.52,
        3,
        -5.62,
        0.52,
        0.21,
        1.72,
        0,
        0.16,
      );
    add(blue, stop, 1.4, -6, 4, 1.25, 0.13);
    // Harbour beacon in the gap between the yard and the market.
    const x = -9.5,
      z = -8.15;
    for (let j = 0; j < 5; j++) {
      const width = 2.48 - j * 0.22;
      add(j % 2 ? coral : cream, x, 0.68 + j * 1.36, z, width, 1.37, width, 2);
    }
    add(blue, x, 6.87, z, 2.45, 0.23, 2.45, 2);
    add(0xffca52, x, 7.52, z, 1.38, 1.16, 1.38, 2);
    for (let j = 0; j < 8; j++) {
      const angle = (j * Math.PI) / 4;
      add(
        blue,
        x + 0.73 * Math.cos(angle),
        7.51,
        z + 0.73 * Math.sin(angle),
        0.09,
        1.19,
        0.09,
      );
    }
    add(coral, x, 8.58, z, 2.24, 1.15, 2.24, 3);
    add(blue, x, 9.24, z, 0.12, 0.65, 0.12, 2);
    for (const dir of [-1, 1])
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        add(
          Math.floor(i / 3) % 2 ? cream : coral,
          stop + dir * 1.44 + 0.36 * Math.sin(angle),
          1.42 + 0.36 * Math.cos(angle),
          -5.78,
          0.26,
          0.26,
          0.25,
          1,
        );
      }
  } else {
    add(0x245c55, stop, 3, -5.6, 4.7, 0.26, 1.62);
    add(0xf1af49, stop, 2.85, -4.79, 4.76, 0.22, 0.14);
    add(0x709f9d, stop, 1.45, -6, 4, 0.99, 0.1);
    tree(-9.7, -8.4, 6);
    for (let i = 0; i < 14; i++) {
      const x = stop - 2.1 + i * 0.32;
      add(0x588342, x, 3.21, -5.15, 0.61, 0.44, 0.62, 1);
      add(i % 2 ? 0xff8370 : 0xffd446, x, 3.35, -4.97, 0.28, 0.3, 0.3, 1);
    }
  }
  add(oak, stop, 0.55, -5.52, 3.7, 0.2, 0.54);
  sign(
    String(road).padStart(2, "0") + " · " + districtName(road, ru),
    stop,
    2.72,
    -4.47,
    3.84,
    ["#14534e", "#824327", "#164779"][style],
    -0.46,
  );
  add(iron, parking - 2.25, 1.3, -5.85, 0.1, 2.6, 0.1);
  sign("P", parking - 2.25, 2.5, -5.77, 1.55, "#2674a4");
  add(0x828784, parking, 0.012, -5.39, 4.5, 0.03, 2);
  for (const dir of [-1, 1])
    add(cream, parking + dir * 2.12, 0.04, -5.39, 0.1, 0.025, 1.95);
  if (style === 2) {
    add(0x3498ab, 10, -0.08, 34, 72, 0.1, 55);
    for (let i = 0; i < 25; i++)
      add(
        0x99d6d2,
        i * 2.63 - 22,
        0.01,
        10 + Math.sin(i * 12) * 3,
        1.4,
        0.02,
        0.08,
      );
    for (let j = 0; j < 23; j++)
      add(oak, 0, 0.24, 6.5 + j * 0.39, 3.2, 0.34, 0.35);
    for (const x of [-1.45, 1.45])
      for (let j = 0; j < 4; j++)
        add(iron, x, 0.56, 7 + j * 2.5, 0.23, 1.14, 0.23, 2);
  }
  if (style === 1) {
    add(0xe6c497, 0, 0.4, 10, 7, 0.8, 7, 2);
    add(0x6cc4cc, 0, 0.82, 10, 6.6, 0.1, 6.6, 2);
    add(0xffdfad, 0, 1.46, 10, 0.76, 2, 0.76, 2);
    add(0xffd69c, 0, 2.31, 10, 3, 0.33, 3, 2);
    add(0x6cc4cc, 0, 2.83, 10, 0.34, 0.92, 0.34, 2);
    add(0xb5e4d4, 0, 3.43, 10, 0.9, 0.9, 0.9, 1);
  }
  for (let j = -30; j < 55; j += 3)
    if (Math.abs(j) > 2) add(0xffdf97, j, 0.005, 0, 1.35, 0.014, 0.095);
  for (let j = -3; j <= 3; j++) add(cream, 0, 0.008, j * 0.72, 2.7, 0.02, 0.37);
  for (const s of [-1, 1]) {
    add(paving, 12, -0.04, s * 4.5, 86, 0.08, 3.7);
    for (let i = -31; i < 55; i++) {
      add(
        i % 2 ? cream : quay ? blue : pine ? 0x995838 : 0xf6d4a5,
        i,
        0.028,
        s * 2.72,
        0.974,
        0.09,
        0.22,
      );
      add(
        [0xceaf8d, 0x95664d, 0x7899a8][style],
        i,
        0.004,
        s * 4.55,
        0.019,
        0.01,
        3.44,
      );
    }
  }
  function tree(x: number, z: number, h: number) {
    if (pine) {
      add(oak, x, h * 0.23, z, 0.36, h * 0.48, 0.36, 2);
      for (let i = 0; i < 3; i++) {
        const w = h * (0.62 - i * 0.1);
        add(
          [0x174e42, 0x247055, 0x519664][i],
          x,
          h * (0.44 + i * 0.19),
          z,
          w,
          h * 0.47,
          w,
          3,
        );
      }
      return;
    }
    add(oak, x, h * 0.27, z, 0.27, h * 0.6, 0.27, 2);
    for (let j = 0; j < 3; j++)
      add(
        [0x417758, 0x599453, 0x91b856][j],
        x + Math.sin(j * 4) * 0.44,
        h * (0.5 + j * 0.15),
        z + Math.cos(j * 4) * 0.44,
        h * 0.71,
        h * 0.68,
        h * 0.69,
        1,
      );
  }
  for (let i = 0; i < 84; i++) {
    const x = i * 2.4 - 90;
    tree(x, -29 + 4 * Math.sin(i), 6 + Math.sin(i * 5) * 2);
    if (!quay) tree(x, 18 + 4 * Math.cos(i), 6 + Math.sin(i) * 2);
    if (i % 2 === 0) {
      add(0xe0b787, x, 3, -37, 4, 6 + (i % 5), 6);
      add(0x537877, x, 6 + (i % 5) * 0.5, -37, 5, 1, 7);
    }
  }
  for (const x of [-32, 56])
    for (let z = -29; z < 23; z += 3.5)
      if (Math.abs(z) > 4) tree(x, z, 5 + Math.sin(z));
  for (let x = -29; x < 54; x += 6) {
    if (x < -24 || x > 48 || (style && Math.abs(x) < 5)) continue;
    if (quay) {
      add(oak, x, 0.58, 6.46, 0.28, 1.26, 0.28, 2);
      add(cream, x, 1.16, 6.46, 0.32, 0.16, 0.32, 2);
      if (x !== -5 && x < 43) add(blue, x + 3, 0.83, 6.46, 6, 0.11, 0.12);
      if (x % 12 === -11 || x % 12 === 1) {
        add(blue, x, 0.29, 10, 4.6, 0.63, 1.85);
        add(cream, x, 0.67, 10, 4.8, 0.22, 1.95);
        add(cream, x + 0.45, 1.15, 10, 2, 1, 1.44);
        add(blue, x + 0.45, 1.34, 10, 1.79, 0.45, 1.49);
        add(coral, x + 0.45, 1.7, 10, 2.33, 0.17, 1.72);
      }
      continue;
    }
    tree(x, 9.5, 3.6 + Math.cos(x));
    for (let j = 0; j < 6; j++) {
      add(0x72994c, x + j, 0.32, 7.5, 1.6, 1, 1.35, 1);
      add(j % 2 ? 0xf78b73 : 0xffd46d, x + j, 0.78, 7.4, 0.45, 0.38, 0.4, 1);
    }
    for (const j of [-1, 1]) add(iron, x + j * 0.85, 0.39, 6, 0.1, 0.83, 0.55);
    for (let j = 0; j < 3; j++)
      add(oak, x, 0.68, 5.82 + j * 0.21, 2.4, 0.14, 0.18);
    add(oak, x, 1.09, 6.32, 2.4, 0.56, 0.14);
  }
  for (const x of [-29, -9, 0, 13, 30, 53]) {
    add(iron, x, 1.6, -5.9, 0.13, 3.3, 0.13, 2);
    add(iron, x, 0.35, -5.9, 0.34, 0.7, 0.34, 2);
    add(iron, x, 3.25, -5.9, 0.91, 0.12, 0.91, 2);
    add(iron, x, 4, -5.9, 0.95, 0.17, 0.95, 2);
    const lamp = new T.Mesh(
      new T.CylinderGeometry(0.34, 0.25, 0.66, 8),
      new T.MeshBasicMaterial({ color: 0xffda80 }),
    );
    lamp.position.set(x, 3.65, -5.9);
    root.add(lamp);
  }
  for (const x of [market, workshop]) {
    const shop = x === market,
      accent = shop
        ? [0xc64e39, spruce, blue][style]
        : [0x236c68, 0x984835, coral][style];
    add(
      shop
        ? [0xf2b479, 0xbf8150, 0xf8e9c9][style]
        : [0x92bdab, 0xe1b180, 0x72afb9][style],
      x,
      2.43,
      -9.3,
      7.4,
      5,
      6.3,
    );
    add(iron, x, 5.02, -9.3, 7.85, 0.34, 6.76);
    add(accent, x, 5.35, -9.3, 7.6, 0.35, 6.55);
    for (let j = -3; j <= 3; j++) {
      add(iron, x + j, 1.6, -6.1, 0.98, 2.77, 0.18);
      add(j % 2 ? 0x608885 : 0x82a8a2, x + j, 1.65, -5.97, 0.82, 2.42, 0.14);
      add(cream, x + j, 2.36, -5.84, 0.91, 0.1, 0.1);
    }
    add(oak, x, 1.33, -5.86, 1.38, 2.84, 0.19);
    add(cream, x, 1.81, -5.74, 1, 1.36, 0.13);
    for (let j = -7; j <= 7; j++) {
      const col = j % 2 ? cream : accent;
      add(col, x + j * 0.5, 3.23, -5.52, 0.5, 0.16, 1.56, 0, 0.29);
      add(col, x + j * 0.5, 2.9, -4.79, 0.5, 0.31, 0.13);
    }
    sign(
      shop ? (ru ? "ЛАВКА" : "MARKET") : ru ? "МАСТЕРСКАЯ" : "WORKSHOP",
      x,
      4.25,
      -6.02,
      4.64,
      "#" + accent.toString(16).padStart(6, "0"),
    );
    for (const s of [-1, 1]) {
      const at = x + s * 2.12;
      add(oak, at, 0.49, -5.82, 1.96, 0.92, 0.81);
      for (let j = 0; j < 4; j++)
        add(0xe4a866, at, 0.2 + j * 0.24, -5.39, 2, 0.16, 0.06);
      if (shop)
        for (let j = 0; j < 8; j++)
          add(
            [0xf2633f, 0x99bb42, 0xffb838][j % 3],
            at + ((j % 4) - 1.5) * 0.44,
            1.13 + Math.floor(j / 4) * 0.23,
            -5.64,
            0.43,
            0.45,
            0.45,
            1,
          );
      else
        for (let j = 0; j < 2; j++) {
          add(
            0xe5b879,
            at + j * 0.33,
            1.25 + j * 0.56,
            -5.77,
            1.07,
            0.54,
            0.62,
          );
          add(cream, at + j * 0.33, 1.25 + j * 0.56, -5.44, 0.17, 0.55, 0.04);
        }
    }
  }
  function lot(l: Lot) {
    const x = plotX(l.id),
      mesh = model(l.plan, false, l.floors, l.sections, l.building, style);
    const size = new T.Box3().setFromObject(mesh).getSize(new T.Vector3());
    const scale = Math.min(1, (l.id === 0 ? 19 : 21) / size.x);
    mesh.scale.set(scale, Math.min(1, scale * 1.9), Math.max(0.69, scale));
    mesh.position.set(
      x,
      (size.y * mesh.scale.y) / 2 - 0.16,
      -6.55 - (size.z * mesh.scale.z) / 2,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    for (const dir of [-1, 1]) {
      if (x !== -18 || dir < 0) tree(x + dir * 7.45, -7.9, 3.8);
      for (let k = 0; k < 4; k++) {
        const sx = x + dir * (7 + k * 0.85);
        add(0x51764b, sx, 0.44, -6.1, 1.67, 1.08, 1.29, 1);
        add(k % 2 ? 0xf59a70 : 0xffda5d, sx, 0.87, -5.89, 0.41, 0.42, 0.43, 1);
      }
    }
    for (let j = 0; j < l.sections; j++) {
      const door = x + (l.sections === 2 ? (j ? 5 : -5) : 0);
      add(0xe3bd83, door, 0.023, -7.3, 2.5, 0.04, 2.4);
      for (const dir of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          const sx = door + dir * (2.4 + k * 0.43);
          add(cream, sx, 0.51, -6.1, 0.31, 1 + 0.07 * Math.cos(k), 0.14);
        }
        add(oak, door + dir * 3.2, 0.6, -6.21, 2.27, 0.16, 0.14);
        add(0x537747, door + dir * 3.2, 0.27, -5.77, 2.3, 0.53, 0.68, 1);
      }
      add(iron, door - 1.45, 0.95, -5.9, 0.15, 1.94, 0.15);
      sign(
        l.building
          ? ru
            ? "СТРОЙКА"
            : "SITE"
          : (l.id ? "№ " + l.id : ru ? "ДВОР" : "YARD") +
              (l.sections > 1 ? " · " + (j + 1) : ""),
        door - 1.45,
        1.84,
        -5.75,
        2.05,
        l.building ? "#a95326" : "#245655",
      );
    }
  }
  lot({
    id: 0,
    plan: p.lease ? studio : (p.plan ?? studio),
    floors: !p.lease && detached(p.plan) ? 1 : 4,
    sections: 1,
    building: false,
  });
  for (const id of [1, 2]) {
    const site = p.street?.find((l) => l.id % 2 === id % 2);
    if (site) lot(site);
    else
      for (let i = -3; i <= 3; i++)
        tree(plotX(id) + i * 2.7, -10 - Math.cos(i) * 2, 5 + Math.sin(i));
  }
  if (!p.visiting) {
    const home = gate(p);
    add(0x23665a, home, 0.034, -5.41, 2.2, 0.045, 0.69);
    for (const s of [-1, 1])
      add(0xffe09c, home + s * 0.79, 0.062, -5.41, 0.15, 0.012, 0.58);
    sign(ru ? "МОЙ ДОМ" : "HOME", home, 2.9, -6.2, 2.6, "#176c58");
  }
  props.forEach((list, i) => {
    const mesh = new T.InstancedMesh(
      batches[i],
      new T.MeshStandardMaterial({ roughness: 0.93 }),
      list.length,
    );
    list.forEach(({ matrix, color }, j) => {
      mesh.setMatrixAt(j, matrix);
      mesh.setColorAt(j, new T.Color(color));
    });
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    root.add(mesh);
  });
  return {
    root,
    drive: traffic(root, p.car === road),
    dispose() {
      root.removeFromParent();
      root.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.material.map?.dispose();
          o.geometry.dispose();
          o.material.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
    },
  };
}
