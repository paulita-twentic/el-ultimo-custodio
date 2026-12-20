/**
 * Modelos 3D de las armas compradas, hechos con piezas simples de Three.js.
 * Se construyen en el espacio del hueco de la mano (handslot) del modelo KayKit: el eje Y
 * sigue el mango, igual que el bastón original (que va de y = -0.9 a y = 1.25).
 */
import {
  ConeGeometry,
  CylinderGeometry,
  BoxGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";

const mat = (color, glow = 0, extra = {}) =>
  new MeshStandardMaterial({
    color,
    emissive: glow ? color : 0x000000,
    emissiveIntensity: glow,
    roughness: 0.6,
    metalness: 0.1,
    ...extra,
  });

function part(geo, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.frustumCulled = false;
  return m;
}

const BUILDERS = {
  wand(g) {
    g.add(part(new CylinderGeometry(0.06, 0.085, 0.95, 8), mat(0x4a2e1c), 0, 0.15, 0));
    g.add(part(new CylinderGeometry(0.1, 0.1, 0.16, 8), mat(0xd8a634, 0.2, { metalness: 0.6 }), 0, -0.22, 0));
    g.add(part(new CylinderGeometry(0.09, 0.09, 0.08, 8), mat(0xd8a634, 0.2, { metalness: 0.6 }), 0, 0.6, 0));
    g.add(part(new SphereGeometry(0.15, 14, 10), mat(0x9ff8ff, 1.6), 0, 0.74, 0));
  },
  ember(g) {
    g.add(part(new CylinderGeometry(0.07, 0.09, 2.05, 8), mat(0x3a2216), 0, 0.12, 0));
    g.add(part(new TorusGeometry(0.26, 0.06, 8, 18), mat(0x4a3a30, 0, { metalness: 0.5 }), 0, 1.25, 0));
    g.add(part(new OctahedronGeometry(0.28, 0), mat(0xff7a1a, 2.2), 0, 1.3, 0));
    g.add(part(new ConeGeometry(0.09, 0.36, 6), mat(0xffb04a, 2), 0, 1.7, 0));
  },
  frost(g) {
    g.add(part(new CylinderGeometry(0.065, 0.08, 1.7, 8), mat(0xc8d8e8, 0, { metalness: 0.5 }), 0, 0.15, 0));
    const ice = mat(0x9fe0ff, 1.2, { transparent: true, opacity: 0.92 });
    g.add(part(new ConeGeometry(0.12, 0.7, 6), ice, 0, 1.3, 0));
    g.add(part(new ConeGeometry(0.09, 0.48, 6), ice, 0.16, 1.12, 0, 0, 0, -0.55));
    g.add(part(new ConeGeometry(0.09, 0.48, 6), ice, -0.16, 1.12, 0, 0, 0, 0.55));
    g.add(part(new ConeGeometry(0.08, 0.42, 6), ice, 0, 1.1, 0.15, 0.55, 0, 0));
    g.add(part(new ConeGeometry(0.08, 0.42, 6), ice, 0, 1.1, -0.15, -0.55, 0, 0));
  },
  void(g) {
    g.add(part(new CylinderGeometry(0.07, 0.085, 0.6, 8), mat(0x2a2238), 0, 0.02, 0));
    g.add(part(new TorusGeometry(0.3, 0.04, 8, 24), mat(0xb08aff, 1.4), 0, 0.68, 0, Math.PI / 2, 0, 0));
    g.add(part(new TorusGeometry(0.3, 0.03, 8, 24), mat(0xb08aff, 1.4), 0, 0.68, 0, 0, 0, 0));
    g.add(part(new IcosahedronGeometry(0.24, 1), mat(0x5a10c0, 1.8), 0, 0.68, 0));
  },
  codex(g) {
    g.add(part(new BoxGeometry(0.62, 0.78, 0.22), mat(0x5a1e2e), 0, 0.15, 0.08));
    g.add(part(new BoxGeometry(0.56, 0.72, 0.16), mat(0xefe2c0), 0.04, 0.15, 0.08));
    g.add(part(new BoxGeometry(0.16, 0.18, 0.25), mat(0xd8a634, 0.7, { metalness: 0.6 }), 0, 0.15, 0.08));
  },
};

export function buildWeaponModel(id) {
  const group = new Group();
  group.name = "weapon_" + id;
  BUILDERS[id]?.(group);
  return { group, hand: id === "codex" ? "left" : "right" };
}
