/**
 * Peinados del mago, hechos con piezas simples de Three.js.
 * Se construyen en el espacio del modelo en pose de reposo (cabeza centrada en y ≈ 1.58,
 * cara hacia +Z, ojos a la altura y ≈ 1.55–1.67) y heroLook.js los cuelga del hueso "head".
 */
import {
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from "three";

export const HAIR_STYLES = ["original", "longBangs", "short", "bun", "braids", "bald"];

const HEAD = { y: 1.58, z: 0.02, rx: 0.6, ry: 0.46, rz: 0.57 };

const FRONT = Math.PI / 2; // en SphereGeometry, phi = π/2 apunta a +Z (la cara)

function piece(geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  m.frustumCulled = false;
  return m;
}

// Casquete: parte de arriba entera y laterales y nuca sin tapar la cara
function cap(g, mat, back = 1.75, scale = 1) {
  const s = (v) => v * scale;
  g.add(
    piece(new SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, 0.95), mat, 0, HEAD.y, HEAD.z, s(HEAD.rx), s(HEAD.ry), s(HEAD.rz)),
    piece(
      new SphereGeometry(1, 24, 12, FRONT + 0.85, Math.PI * 2 - 1.7, 0.85, back - 0.85),
      mat,
      0,
      HEAD.y,
      HEAD.z,
      s(HEAD.rx),
      s(HEAD.ry),
      s(HEAD.rz),
    ),
  );
}

const BUILDERS = {
  // Melena larga con flequillo hasta los ojos
  longBangs(g, mat) {
    cap(g, mat, 1.9, 1.03);
    // Flequillo: franja delantera que baja hasta la altura de los ojos
    g.add(
      piece(
        new SphereGeometry(1, 20, 8, FRONT - 0.95, 1.9, 0.75, 0.62),
        mat,
        0,
        HEAD.y,
        HEAD.z,
        HEAD.rx * 1.07,
        HEAD.ry * 1.07,
        HEAD.rz * 1.07,
      ),
    );
    // Puntas del flequillo
    for (let k = -3; k <= 3; k++) {
      const a = FRONT + k * 0.24;
      const x = -Math.cos(a) * HEAD.rx * 1.04 * Math.sin(1.32);
      const z = HEAD.z + Math.sin(a) * HEAD.rz * 1.06 * Math.sin(1.32);
      const tip = piece(new ConeGeometry(0.075, 0.16, 5), mat, x, HEAD.y + 0.06, z);
      tip.rotation.x = Math.PI;
      g.add(tip);
    }
    // Melena: cortina que cae por detrás y por los lados hasta los hombros
    const curtain = new CylinderGeometry(0.6, 0.7, 0.85, 24, 1, true, 0.95, Math.PI * 2 - 1.9);
    g.add(piece(curtain, mat, 0, HEAD.y - 0.35, HEAD.z - 0.02, 1.02, 1, 0.98));
    // Mechones delanteros que enmarcan la cara
    for (const side of [-1, 1]) {
      const lock = piece(new CylinderGeometry(0.1, 0.13, 0.8, 8), mat, side * 0.54, HEAD.y - 0.3, HEAD.z + 0.2);
      lock.rotation.z = side * -0.08;
      g.add(lock);
    }
  },
  // Corto y despeinado
  short(g, mat) {
    cap(g, mat, 1.55);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const spike = piece(new ConeGeometry(0.09, 0.22, 5), mat, Math.sin(a) * 0.22, HEAD.y + HEAD.ry * 0.93, HEAD.z + Math.cos(a) * 0.2 - 0.05);
      spike.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
      g.add(spike);
    }
  },
  // Moño alto
  bun(g, mat) {
    cap(g, mat, 1.7);
    g.add(piece(new SphereGeometry(0.2, 14, 10), mat, 0, HEAD.y + 0.42, HEAD.z - 0.32));
    g.add(piece(new CylinderGeometry(0.13, 0.15, 0.08, 12), mat, 0, HEAD.y + 0.3, HEAD.z - 0.3));
  },
  // Dos trenzas
  braids(g, mat) {
    cap(g, mat, 1.75);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const r = 0.11 - k * 0.008;
        g.add(piece(new SphereGeometry(r, 10, 8), mat, side * 0.56, HEAD.y - 0.15 - k * 0.15, HEAD.z - 0.12));
      }
      g.add(piece(new ConeGeometry(0.07, 0.14, 6), mat, side * 0.56, HEAD.y - 0.15 - 5 * 0.15 + 0.02, HEAD.z - 0.12));
    }
  },
};

// Cuero cabelludo: tapa los huecos que deja el pelo original al quitarlo (sin tapar la cara)
function scalp(g, mat) {
  // Algo más pequeño que la cabeza y con una ventana para la cara: solo asoma por los huecos
  const sc = [HEAD.rx * 0.94, HEAD.ry * 0.99, HEAD.rz * 0.9];
  g.add(
    piece(new SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, 1.2), mat, 0, HEAD.y - 0.01, HEAD.z - 0.01, ...sc),
    piece(new SphereGeometry(1, 28, 14, FRONT + 0.65, Math.PI * 2 - 1.3, 1.15, 1.85), mat, 0, HEAD.y - 0.01, HEAD.z - 0.01, ...sc),
  );
}

/** Devuelve el grupo del peinado (vacío para "original"). Sin pelo, el cuero es del color de la piel. */
export function buildHair(style, color, skinColor) {
  const group = new Group();
  group.name = "hair_" + style;
  const mat = new MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, side: DoubleSide, flatShading: true });
  if (style === "bald") {
    scalp(group, new MeshStandardMaterial({ color: skinColor, roughness: 0.7, metalness: 0 }));
  } else if (BUILDERS[style]) {
    scalp(group, mat);
    BUILDERS[style](group, mat);
  }
  return group;
}
