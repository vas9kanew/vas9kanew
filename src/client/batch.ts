import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Only direct, static, untextured surfaces from one paint palette.
// Moving parts remain in their own groups. Keep lights and glass separate.
export function batchPaint(parent: T.Object3D, shadows = true) {
  const parts: T.BufferGeometry[] = [];
  let base: T.MeshStandardMaterial | undefined;
  for (const child of [...parent.children]) {
    if (!(child instanceof T.Mesh) || child instanceof T.InstancedMesh)
      continue;
    const m = child.material;
    if (
      !(m instanceof T.MeshStandardMaterial) ||
      m.map ||
      m.transparent ||
      m.vertexColors ||
      m.emissive.getHex() !== 0
    )
      continue;
    base ??= m;
    if (
      m.roughness !== base.roughness ||
      m.metalness !== base.metalness ||
      m.side !== base.side
    )
      continue;
    child.updateMatrix();
    const g: T.BufferGeometry = child.geometry;
    g.applyMatrix4(child.matrix);
    // Store linear RGB as normalized 16-bit values to preserve dark paint.
    const colors = new Uint16Array(3 * g.attributes.position.count);
    const rgb = m.color.toArray().map((v) => Math.round(v * 65535));
    for (let i = 0; i < colors.length; i += 3) colors.set(rgb, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3, true));
    parts.push(g);
    child.removeFromParent();
  }
  if (!base) return;
  const mat = base.clone();
  mat.color.set(0xffffff);
  mat.vertexColors = true;
  const mixed = parts.some((g) => !!g.index !== !!parts[0].index);
  const mesh = new T.Mesh(
    mergeGeometries(
      mixed ? parts.map((g) => (g.index ? g.toNonIndexed() : g)) : parts,
    ),
    mat,
  );
  mesh.castShadow = mesh.receiveShadow = shadows;
  parent.add(mesh);
}
