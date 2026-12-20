/**
 * Obstáculos de los mundos 2 y 3, dibujados en el mapa con letras:
 *  - "T" árbol del bosque (tronco grueso y copa baja de colores del tema)
 *  - "m" seta gigante con el sombrero luminoso y setitas alrededor
 *  - "v" brasero de piedra con una llama que flota y gira
 * Bloquean el paso como un pilar (eso lo marca level.js en la rejilla).
 * Árboles y setas van en InstancedMesh (unas pocas llamadas de dibujo aunque haya muchos).
 */
import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  OctahedronGeometry,
  SphereGeometry,
} from "three";
import { rand } from "../core/utils.js";
import { envMaterial, envModel } from "./envModels.js";
import { coneGeometry, foliageGeometry, isSharedGeometry, paintedMaterial, trunkGeometry } from "./painted.js";

const dummy = new Object3D();
const tmpColor = new Color();

const pick = (arr) => arr[(Math.random() * arr.length) | 0];

function instanced(geo, mat, items, shadows) {
  if (!items.length) {
    if (!isSharedGeometry(geo)) {
      geo.dispose();
    }
    return null;
  }
  const mesh = new InstancedMesh(geo, mat, items.length);
  items.forEach((it, k) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(it.rx ?? 0, it.ry ?? Math.random() * Math.PI * 2, it.rz ?? 0);
    dummy.scale.set(it.s, it.sy ?? it.s, it.s);
    dummy.updateMatrix();
    mesh.setMatrixAt(k, dummy.matrix);
    mesh.setColorAt(k, tmpColor.set(it.color).multiplyScalar(it.k ?? 1));
  });
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Copa del árbol según theme.tree: "round" (por defecto), "pine" (conos nevados), "palm" (hojas planas),
 * "cactus" (brazos verdes, sin copa) o "dead" (ramas desnudas). Añade piezas a las listas que recibe.
 * La usan también los árboles de fuera de la muralla (decor.js), con una escala menor.
 */
export function treeCrown(theme, x, z, s, canopies, cones, trunks, k = 1) {
  const leaf = pick(theme.foliage);
  const shape = theme.tree ?? "round";
  if (shape === "pine") {
    cones.push({ x, y: 2.4 * s, z, s: 1 * s, sy: 1.1 * s, color: leaf, k: rand(0.85, 1) * k });
    cones.push({ x, y: 3.5 * s, z, s: 0.75 * s, sy: 0.9 * s, color: leaf, k: rand(0.95, 1.1) * k });
    cones.push({ x, y: 4.4 * s, z, s: 0.45 * s, sy: 0.7 * s, color: theme.snowCap ?? leaf, k: 1.05 * k });
  } else if (shape === "palm") {
    for (let f = 0; f < 5; f++) {
      const a = (f / 5) * Math.PI * 2 + rand(0, 0.5);
      canopies.push({
        x: x + Math.cos(a) * 0.9 * s,
        y: 3.4 * s,
        z: z + Math.sin(a) * 0.9 * s,
        s: 0.75 * s,
        sy: 0.16 * s,
        rx: Math.sin(a) * 0.35,
        rz: -Math.cos(a) * 0.35,
        ry: a,
        color: leaf,
        k: rand(0.85, 1.1) * k,
      });
    }
  } else if (shape === "cactus") {
    for (const side of [-1, 1]) {
      if (Math.random() < 0.8) {
        const h = rand(1.2, 2);
        trunks.push({ x: x + side * 0.6 * s, y: h * s, z, s: 0.55 * s, sy: 0.4 * s, color: leaf, k });
        trunks.push({ x: x + side * 0.35 * s, y: (h - 0.35) * s, z, s: 0.5 * s, sy: 0.2 * s, rz: side * 1.4, ry: 0, color: leaf, k });
      }
    }
  } else if (shape === "dead") {
    for (let f = 0; f < 3; f++) {
      const a = rand(0, Math.PI * 2);
      trunks.push({
        x: x + Math.cos(a) * 0.45 * s,
        y: 2.3 * s,
        z: z + Math.sin(a) * 0.45 * s,
        s: 0.35 * s,
        sy: 0.5 * s,
        rx: -Math.sin(a) * 0.8,
        rz: Math.cos(a) * 0.8,
        ry: 0,
        color: theme.trunk,
        k,
      });
    }
  } else {
    canopies.push({ x, y: 2.9 * s, z, s: 1.15 * s, sy: 0.9 * s, color: leaf, k: rand(0.85, 1) * k });
    canopies.push({ x: x + rand(-0.4, 0.4), y: 3.7 * s, z: z + rand(-0.4, 0.4), s: 0.8 * s, color: leaf, k: rand(1, 1.2) * k });
  }
}

export function buildProps(lvl, theme, { trees, mushrooms, braziers, wallMat, topMat, glowMat }) {
  const { group } = lvl;
  const flat = { flatShading: true };

  // ----- Árboles -----
  const trunks = [];
  const canopies = [];
  const cones = [];
  const modelTrees = [];
  const roundTree = !theme.tree || theme.tree === "round";
  for (const p of trees) {
    const s = rand(1, 1.2);
    if (roundTree && envModel("tree")) {
      // Árbol de Tripo, algo más grande que la casilla que bloquea
      modelTrees.push({ x: p.x, y: 0, z: p.z, s: 4.4 * s, color: tmpColor.set(pick(theme.foliage)).multiplyScalar(rand(0.9, 1.1)).getHex() });
      continue;
    }
    const cactus = theme.tree === "cactus";
    trunks.push({
      x: p.x,
      y: (cactus ? 1.4 : 1.1) * s,
      z: p.z,
      s: cactus ? 1.25 * s : s,
      sy: cactus ? 1.3 * s : s,
      color: cactus ? theme.foliage[0] : theme.trunk,
      k: rand(0.85, 1.1),
    });
    // Raíces que asoman en la base
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + rand(0, 1);
      trunks.push({
        x: p.x + Math.cos(a) * 0.45,
        y: 0.15,
        z: p.z + Math.sin(a) * 0.45,
        s: 0.45,
        sy: 0.25,
        rz: Math.cos(a) * 0.9,
        rx: -Math.sin(a) * 0.9,
        ry: 0,
        color: theme.trunk,
        k: 0.9,
      });
    }
    treeCrown(theme, p.x, p.z, s, canopies, cones, trunks);
  }
  // ----- Setas -----
  const capColor = theme.mushroom ?? 0xff6b6b;
  const stems = [];
  const caps = [];
  const spots = [];
  for (const p of mushrooms) {
    const s = rand(0.95, 1.15);
    stems.push({ x: p.x, y: 0.85 * s, z: p.z, s: 1 * s, sy: s, color: 0xeadfc8, k: rand(0.9, 1) });
    caps.push({ x: p.x, y: 1.55 * s, z: p.z, s: 1.15 * s, sy: 0.75 * s, color: capColor, k: rand(0.9, 1.1) });
    // Motas claras sobre el sombrero
    for (let k = 0; k < 5; k++) {
      const a = rand(0, Math.PI * 2);
      const r = rand(0.35, 0.8) * s;
      spots.push({
        x: p.x + Math.cos(a) * r,
        y: 1.55 * s + Math.sqrt(Math.max(0, 1 - (r / (1.15 * s)) ** 2)) * 0.75 * s,
        z: p.z + Math.sin(a) * r,
        s: rand(0.09, 0.15),
        sy: 0.05,
        color: 0xfff6e0,
      });
    }
    // Setitas alrededor (dentro de la casilla bloqueada)
    for (let k = 0; k < 3; k++) {
      const a = rand(0, Math.PI * 2);
      const sm = rand(0.25, 0.4);
      const x = p.x + Math.cos(a) * 0.75;
      const z = p.z + Math.sin(a) * 0.75;
      stems.push({ x, y: 0.85 * sm, z, s: sm, sy: sm, color: 0xeadfc8 });
      caps.push({ x, y: 1.55 * sm, z, s: 1.15 * sm, sy: 0.75 * sm, color: capColor, k: rand(0.9, 1.2) });
    }
    lvl.glows.push({ x: p.x, y: 1.6, z: p.z });
  }
  const capMat = paintedMaterial("rock", {
    emissive: new Color(capColor).multiplyScalar(0.22),
  });
  const meshes = [
    envModel("tree") ? instanced(envModel("tree").geometry, envMaterial("tree"), modelTrees, true) : null,
    instanced(trunkGeometry(0.35, 0.5, 2.2), paintedMaterial("bark", {}, 0.2), trunks, true),
    instanced(foliageGeometry(1.25), paintedMaterial("leaf"), canopies, true),
    instanced(coneGeometry(1.2, 2), paintedMaterial("leaf"), cones, true),
    instanced(new CylinderGeometry(0.28, 0.4, 1.7, 12), paintedMaterial("bark", {}, 0.25), stems, true),
    instanced(new SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), capMat, caps, true),
    instanced(new IcosahedronGeometry(1, 0), new MeshLambertMaterial({ emissive: 0x555044 }), spots, false),
  ];
  for (const m of meshes) {
    if (m) {
      group.add(m);
    }
  }

  // ----- Braseros -----
  if (braziers.length) {
    const baseGeo = new CylinderGeometry(0.62, 0.85, 1.1, 8);
    const bowlGeo = new CylinderGeometry(0.95, 0.6, 0.45, 8);
    const emberGeo = new CylinderGeometry(0.78, 0.78, 0.08, 8);
    const flameGeo = new ConeGeometry(0.42, 1.2, 6);
    const coreGeo = new OctahedronGeometry(0.3);
    const emberMat = new MeshLambertMaterial({ color: 0x3a1a10, emissive: theme.glow, emissiveIntensity: 0.8 });
    const coreMat = new MeshLambertMaterial({ color: 0xfff0c0, emissive: 0xffe0a0, emissiveIntensity: 1.5 });
    for (const p of braziers) {
      const base = new Mesh(baseGeo, wallMat);
      base.position.set(p.x, 0.55, p.z);
      const bowl = new Mesh(bowlGeo, topMat);
      bowl.position.set(p.x, 1.3, p.z);
      const embers = new Mesh(emberGeo, emberMat);
      embers.position.set(p.x, 1.5, p.z);
      base.castShadow = bowl.castShadow = true;
      // La llama es un grupo que level/flow anima (gira y sube y baja) como las gemas de los pilares
      const flame = new Mesh(flameGeo, glowMat);
      flame.position.set(p.x, 2.2, p.z);
      const core = new Mesh(coreGeo, coreMat);
      core.position.set(0, -0.25, 0);
      flame.add(core);
      group.add(base, bowl, embers, flame);
      lvl.glows.push({ x: p.x, y: 2.2, z: p.z, mesh: flame });
    }
  }
}
