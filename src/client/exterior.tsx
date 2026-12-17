import React, { useEffect, useRef } from "react";
import * as T from "three";
import { flat, colors } from "../shared/flat.js";
import { mixed, blockPlan, detached, project } from "../shared/houses.js";
import { doorstep, doorPositions } from "../shared/building.js";

type Point = [number, number, number];
// Both scales of the model use the same wall edges, including sloping bays.
export function model(
  plan: number,
  cut: boolean,
  levels: number,
  sections: number,
  building: boolean,
  district = 0,
) {
  const cells = flat(plan),
    { house, kind, improved } = project(plan),
    solo = detached(plan),
    entry = doorstep(plan);
  const positions: number[] = [],
    shades: number[] = [];
  function tri(color: number | string, a: Point, b: Point, c: Point) {
    positions.push(...a, ...b, ...c);
    const tint = new T.Color(color);
    for (let i = 0; i < 3; i++) shades.push(tint.r, tint.g, tint.b);
  }
  function quad(
    color: number | string,
    a: Point,
    b: Point,
    c: Point,
    d: Point,
  ) {
    tri(color, a, b, c);
    tri(color, a, c, d);
  }
  function slab(color: number | string, outline: Point[], height: number) {
    const lid = outline.map(([x, y, z]): Point => [x, y + height, z]);
    quad(color, lid[0], lid[1], lid[2], lid[3]);
    outline.forEach((v, i) =>
      quad(color, v, outline[(i + 1) % 4], lid[(i + 1) % 4], lid[i]),
    );
  }
  function box(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    slab(
      color,
      [
        [x - w / 2, y, z - d / 2],
        [x - w / 2, y, z + d / 2],
        [x + w / 2, y, z + d / 2],
        [x + w / 2, y, z - d / 2],
      ],
      h,
    );
  }
  const wall =
      district === 1 ? 0xc99159 : district === 2 ? 0xe2f1e9 : house.wall,
    roof = district === 1 ? 0x215244 : district === 2 ? 0x264e77 : house.roof,
    wood = district === 2 ? 0x33758a : 0x815039,
    cream = 0xffedcc,
    glass = 0x46757d,
    gold = 0xfab251;
  const width = Math.max(...cells.map((c) => c.x)) + 6;
  const units = solo || cut ? [0] : doorPositions(plan);
  const floors = cut ? 1 : levels;
  const block = mixed(plan) && !cut;
  const front = entry.z + 0.5,
    back = block
      ? front - 15
      : Math.min(...cells.map((c) => c.z - 3 - Math.max(c.left, c.right)));
  const left = block ? -19.5 : units[0] - entry.x - 3,
    right = block ? 31.5 : units.at(-1)! - entry.x - 3 + width;
  const mid = (left + right) / 2,
    span = right - left;
  for (const [n, dx] of units.entries()) {
    const base = block ? blockPlan(kind, n) : plan,
      cells = flat(base),
      entry = doorstep(base);
    for (const c of cells) {
      const x = c.x + dx - entry.x,
        z = c.z + front - entry.z - 0.5;
      const edge: Point[] = [
        [x - 3, 0, z - 3 - c.left],
        [x - 3, 0, z + 3],
        [x + 3, 0, z + 3],
        [x + 3, 0, z - 3 - c.right],
      ];
      if (building && !cut) {
        slab(0xc3b7a4, edge, 0.4);
        for (const [a, , b] of edge) box(wood, a, 0, b, 0.22, 3 * floors, 0.22);
        for (let i = 1; i <= floors; i++)
          slab(
            0xdba460,
            edge.map(([a, , b]): Point => [a, 3 * i, b]),
            0.13,
          );
        continue;
      }
      slab(cut ? colors[c.id] : wall, edge, cut ? 0.18 : floors * 3);
      const sides = [
        [-6, 0],
        [0, 6],
        [6, 0],
        [0, -6],
      ];
      for (const [i, [a0, b0]] of sides.entries()) {
        const shared = cells.some((q) => q.x === c.x + a0 && q.z === c.z + b0);
        if (shared && !cut) continue;
        const [ax, , az] = edge[i],
          [bx, , bz] = edge[(i + 1) % 4],
          len = Math.hypot(bx - ax, bz - az),
          u = (bx - ax) / len,
          v = (bz - az) / len;
        const pt = (t: number, y: number, d: number): Point => [
          (ax + bx) / 2 + t * u - d * v,
          y,
          (az + bz) / 2 + t * v + d * u,
        ];
        function stripe(
          col: number,
          t: number,
          y: number,
          w: number,
          h: number,
          d: number,
          depth = 0.08,
        ) {
          slab(
            col,
            [
              pt(t - w / 2, y, d),
              pt(t + w / 2, y, d),
              pt(t + w / 2, y, d + depth),
              pt(t - w / 2, y, d + depth),
            ],
            h,
          );
        }
        const door = i === 1 && c.x === entry.x && z + 3 === front;
        if (cut) {
          for (const sign of [-1, 1])
            stripe(
              cream,
              (sign * (len + 1.5)) / 4,
              0.18,
              (len - 1.5) / 2,
              0.68,
              -0.1,
              0.2,
            );
          stripe(
            door ? gold : shared ? 0x463831 : glass,
            0,
            0.18,
            1.5,
            shared || door ? 0.04 : 0.32,
            0,
            0.12,
          );
          continue;
        }
        stripe(wood, 0, 0.01, len, 0.32, 0);
        for (let f = 0; f < floors; f++) {
          const y = 3 * f;
          stripe(cream, 0, y + 2.77, len, 0.23, 0.03);
          stripe(wood, -len / 2 + 0.12, y, 0.19, 2.82, 0.05);
          if (door && (!solo || !f)) {
            if (solo) {
              stripe(wood, 0, 0, 4, 0.16, 0.15, 2.1);
              stripe(cream, 0, 0.03, 2, 0.07, 2.25, 0.48);
              for (const sign of [-1, 1]) {
                stripe(wood, sign * 1.52, 0, 0.2, 2.64, 1.88, 0.2);
                stripe(cream, sign * 1.52, 0, 0.34, 0.6, 1.81, 0.34);
              }
              stripe(roof, 0, 2.57, 4.15, 0.19, 0, 2.26);
              for (let i = -3; i <= 3; i++)
                stripe(wood, i * 0.58, 2.75, 0.1, 0.1, 0, 2.31);
            }
            stripe(wood, 0, y, 1.78, 2.55, 0.12);
            stripe(roof, 0, y, 1.44, 2.32, 0.24);
            stripe(gold, 0.48, y + 1, 0.13, 0.14, 0.36);
            stripe(0xffdd91, 0, y + 1.6, 0.85, 0.45, 0.36);
            stripe(roof, 0, y + 2.52, 2.35, 0.16, 0.17, solo ? 1.42 : 0.3);
          } else {
            if (solo && (kind === 3 || kind === 4)) {
              stripe(wood, 0, y + 0.18, 5.4, 2.5, 0.08);
              for (const j of [-2, -1, 0, 1, 2])
                stripe(
                  j === 1 ? 0x8dadac : glass,
                  j,
                  y + 0.31,
                  0.91,
                  2.22,
                  0.18,
                );
              stripe(cream, 0, y + 2.64, 5.8, 0.12, 0.12, 0.69);
              if (kind === 3)
                for (const sign of [-1, 1])
                  for (let j = 0; j < 3; j++)
                    stripe(wood, sign * (2.42 + j * 0.18), y, 0.12, 2.8, 0.33);
              continue;
            }
            if (solo) {
              for (const sign of [-1, 1]) {
                stripe(
                  kind === 2 ? 0x427980 : roof,
                  sign * 1.36,
                  y + 0.74,
                  0.55,
                  1.77,
                  0.09,
                );
                for (let j = 0; j < 6; j++)
                  stripe(
                    wood,
                    sign * 1.36,
                    y + 0.87 + j * 0.27,
                    0.53,
                    0.055,
                    0.19,
                  );
              }
            }
            stripe(wood, 0, y + 0.7, 2.06, 1.81, 0.08);
            stripe(cream, 0, y + 0.8, 1.93, 1.62, 0.18);
            stripe(glass, 0, y + 0.92, 1.66, 1.39, 0.28);
            stripe(cream, 0, y + 0.92, 0.1, 1.4, 0.39);
            stripe(cream, 0, y + 1.88, 1.7, 0.1, 0.39);
            if (solo && (kind === 3 || kind === 4)) {
              stripe(wood, 0, y + 0.18, 5.4, 2.5, 0.08);
              for (const j of [-2, -1, 0, 1, 2])
                stripe(
                  j === 1 ? 0x8dadac : glass,
                  j,
                  y + 0.31,
                  0.91,
                  2.22,
                  0.18,
                );
              stripe(cream, 0, y + 2.64, 5.8, 0.12, 0.12, 0.69);
              if (kind === 3)
                for (const sign of [-1, 1])
                  for (let j = 0; j < 3; j++)
                    stripe(wood, sign * (2.42 + j * 0.18), y, 0.12, 2.8, 0.33);
              continue;
            }
            if (solo) {
              for (const sign of [-1, 1]) {
                stripe(
                  kind === 2 ? 0x427980 : roof,
                  sign * 1.36,
                  y + 0.74,
                  0.55,
                  1.77,
                  0.09,
                );
                for (let j = 0; j < 6; j++)
                  stripe(
                    wood,
                    sign * 1.36,
                    y + 0.87 + j * 0.27,
                    0.53,
                    0.055,
                    0.19,
                  );
              }
            }
            stripe(wood, 0, y + 0.72, 2.24, 0.14, 0.18, 0.4);
            if (improved) {
              stripe(roof, 0, y + 2.44, 2.65, 0.2, 0.15, 0.73);
              stripe(0x588449, 0, y + 0.83, 1.89, 0.23, 0.41, 0.24);
              for (const k of [-0.68, -0.28, 0.21, 0.65])
                stripe(
                  k < 0 ? gold : 0xe57560,
                  k,
                  y + 1,
                  0.21,
                  0.23,
                  0.51,
                  0.17,
                );
            }
          }
        }
      }
      if (cut) continue;
      const h = floors * 3;
      const rim = edge.map(([a, , b]): Point => [a, h, b]);
      slab(roof, rim, 0.24);
      if (solo && (kind === 0 || kind === 3)) {
        const y = h + 0.25,
          r = y + (kind === 3 ? 2.88 : 1.95),
          a = z - 3 - (c.left + c.right) / 2;
        const peak: Point = [x, r, a],
          tip: Point = [x, r, z + 3];
        for (const sign of [-1, 1]) {
          const l: Point = [
              x + 3 * sign,
              y,
              z - 3 - (sign < 0 ? c.left : c.right),
            ],
            v: Point = [x + 3 * sign, y, z + 3];
          quad(
            sign === 1 ? roof : new T.Color(roof).multiplyScalar(0.74).getHex(),
            l,
            v,
            tip,
            peak,
          );
          tri(wall, v, tip, [x, y, z + 3]);
          tri(wall, l, peak, [x, y, a]);
        }
        if (!cells.some((q) => q.x === c.x && q.z === c.z + 6)) {
          box(wood, x, y, z + 3.04, 0.16, r - y, 0.13);
          box(glass, x, y + 0.19, z + 3.12, 1, 0.68, 0.12);
          box(cream, x, y + 0.17, z + 3.22, 0.09, 0.72, 0.08);
        }
        if (c.id === 1) {
          box(0x9f5941, x + 1.6, h, z, 1, 3, 0.87);
          box(cream, x + 1.6, h + 3, z, 1.2, 0.24, 1.08);
        }
      } else if (kind !== 2 && kind !== 4 && kind !== 7) {
        const top: Point = [
          x,
          h + (solo ? 1.9 : 1.12),
          z - (c.left + c.right) / 4,
        ];
        rim.forEach(([a, , b], i) => {
          const [e, , g] = rim[(i + 1) % 4];
          tri(
            i % 2 ? roof : new T.Color(roof).multiplyScalar(0.79).getHex(),
            [a, h + 0.23, b],
            [e, h + 0.23, g],
            top,
          );
        });
      } else {
        box(kind === 2 ? 0xe6ae7d : 0x537965, x, h + 0.26, z, 5.6, 0.15, 5.6);
        if (solo && kind === 2 && c.id === 0) {
          for (const i of [-1, 1])
            for (const j of [-1, 1])
              box(wood, x + i * 2, h, z + j * 2, 0.14, 2.34, 0.14);
          for (let j = -4; j <= 4; j++)
            box(wood, x + j * 0.52, h + 2.34, z, 0.23, 0.16, 4.65);
        }
        if (improved)
          for (let j = -1; j <= 1; j++)
            box(0x2d485d, x + j * 1.23, h + 0.44, z, 1.15, 0.14, 3);
      }
    }
  }
  if (!solo && !cut) {
    for (let f = 0; f < floors; f++) {
      box(cream, mid, f * 3 - 0.04, front + 2.625, span, 0.23, 5.25);
      box(roof, mid, f * 3 + 0.1, front + 5.1, span, 0.74, 0.18);
      box(wood, mid, f * 3 + 0.86, front + 5.1, span, 0.11, 0.24);
      for (let k = left + 0.5; k < right; k += 3)
        box(wood, k, f * 3 + 0.12, front + 4.97, 0.21, 3, 0.23);
    }
    box(roof, mid, floors * 3, front + 2.65, span, 0.35, 5.4);
    box(wall, 0, 0, front + 3.7, 3.4, floors * 3 + 1, 4.3);
    box(roof, 0, floors * 3 + 1, front + 3.7, 3.8, 0.35, 4.7);
    for (let j = 1; j < floors; j++)
      box(glass, 0, 3 * j + 0.6, front + 5.9, 1.89, 1.76, 0.13);
    box(wood, 0, 0, front + 5.92, 2.2, 2.55, 0.24);
    box(gold, 0, 2.59, front + 6.35, 3, 0.23, 1.32);
  }
  const end = front + (cut ? 1 : solo ? 6 : 9);
  box(0x7c9962, mid, -0.46, (back + end) / 2, span + 5, 0.45, end - back + 3);
  if (!cut) {
    box(0xebcc95, 0, 0.01, end - 2, 2, 0.03, 7);
    for (const dir of [-1, 1]) {
      const tx = mid + dir * (span / 2 + 1.1);
      for (let i = 0; i < 3; i++) {
        const tz = back + 1 + (i * (end - back)) / 3;
        box(wood, tx, 0, tz, 0.46, 2.6, 0.46);
        for (let j = 0; j < 3; j++) {
          const ring = (k: number): Point => [
            tx + Math.cos((k * Math.PI) / 4) * (1.62 - j * 0.32),
            1.1 + j * 0.86,
            tz + Math.sin((k * Math.PI) / 4) * (1.62 - j * 0.32),
          ];
          for (let k = 0; k < 8; k++)
            tri([0x305c45, 0x497956, 0x74a861][j], ring(k), ring(k + 1), [
              tx,
              3 + j * 0.76,
              tz,
            ]);
        }
      }
      if (solo && improved)
        for (let i = 0; i < 7; i++)
          box(cream, dir * (1.5 + i * 0.52), 0, front + 4.97, 0.38, 0.82, 0.16);
    }
  }
  if (block && sections === 2) {
    const n = positions.length;
    for (let i = 0; i < n; i++) {
      positions.push(positions[i] + (i % 3 === 0 ? span + 1 : 0));
      shades.push(shades[i]);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  geo.computeVertexNormals();
  geo.center();
  return new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      flatShading: true,
    }),
  );
}
export function Exterior({
  plan,
  cut,
  levels,
  sections,
  building,
}: {
  plan: number;
  cut: boolean;
  levels: number;
  sections: number;
  building: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    angle = useRef(0.57);
  const shared = useRef<T.WebGLRenderer | null>(null);
  useEffect(() => {
    const r = new T.WebGLRenderer({
      canvas: ref.current!,
      alpha: true,
      antialias: true,
    });
    shared.current = r;
    return () => {
      shared.current = null;
      r.dispose();
      r.forceContextLoss();
    };
  }, []);
  useEffect(() => {
    const el = ref.current!,
      renderer = shared.current!;
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 600),
      mesh = model(plan, cut, levels, sections, building);
    const sun = new T.DirectionalLight(0xffeed5, 2.15);
    sun.position.set(-8, 14, 6);
    scene.add(mesh, sun, new T.HemisphereLight(0xfff8ed, 0xffddba, 1.65));
    const bounds = new T.Box3().setFromObject(mesh);
    function draw() {
      const a = angle.current,
        aspect = el.clientWidth / el.clientHeight;
      camera.position.set(
        150 * Math.sin(a),
        cut ? 285 : soloHeight(),
        150 * Math.cos(a),
      );
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const size = bounds.clone().applyMatrix4(camera.matrixWorldInverse);
      const s = Math.max(size.max.x / aspect, size.max.y) * 1.06;
      camera.left = -s * aspect;
      camera.right = s * aspect;
      camera.top = s;
      camera.bottom = -s;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
    function soloHeight() {
      return detached(plan) ? 99 : 70;
    }
    const fit = () => {
      if (el.clientWidth && el.clientHeight) {
        renderer.setSize(el.clientWidth * 1.6, el.clientHeight * 1.6, false);
        draw();
      }
    };
    const resize = new ResizeObserver(fit);
    resize.observe(el);
    fit();
    let start = 0;
    el.onpointerdown = (e) => {
      el.setPointerCapture(e.pointerId);
      start = e.clientX;
    };
    el.onpointermove = (e) => {
      if (el.hasPointerCapture(e.pointerId)) {
        angle.current += (e.clientX - start) * 0.015;
        start = e.clientX;
        draw();
      }
    };
    return () => {
      resize.disconnect();
      mesh.geometry.dispose();
      mesh.material.dispose();
      el.onpointermove = el.onpointerdown = null;
    };
  }, [plan, cut, levels, sections, building]);
  return <canvas className="house-preview" ref={ref} />;
}
