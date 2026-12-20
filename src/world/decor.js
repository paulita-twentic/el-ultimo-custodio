/**
 * Decoración 3D del escenario: matas de hierba que se mecen, flores, piedras, arbustos, musgo
 * sobre los muros, nenúfares y juncos en los estanques, ondas en el agua y bosque alrededor.
 * Todo va en InstancedMesh (pocas llamadas de dibujo) y sin sombras propias, para que vaya fluido en móvil.
 * Nada de esto bloquea el paso: en las casillas transitables solo hay detalles pequeños y planos.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  RingGeometry,
} from "three";
import { IS_TOUCH, TILE, rand } from "../core/utils.js";
import { coneGeometry, foliageGeometry, isSharedGeometry, paintedMaterial, rockGeometry, trunkGeometry } from "./painted.js";
import { envMaterial, envModel } from "./envModels.js";
import { addBlobShadows } from "./shadows.js";
import { treeCrown } from "./props.js";
import { makeOuterGrassTexture } from "./textures.js";
import { T_BLOCK, T_GRASS, T_PATH, T_RUBBLE, T_WATER } from "./terrain.js";

const time = { value: 0 };

/** Lambert con viento: los vértices altos se balancean según la posición de cada instancia. */
function windMaterial(params, strength) {
  const mat = new MeshLambertMaterial(params);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 wpos = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        #else
          vec3 wpos = vec3(0.0);
        #endif
        float hgt = max(position.y, 0.0);
        float sway = sin(uTime * 1.7 + wpos.x * 0.55 + wpos.z * 0.35) + 0.4 * sin(uTime * 3.1 + wpos.z);
        transformed.x += sway * hgt * ${strength.toFixed(3)};
        transformed.z += cos(uTime * 1.2 + wpos.x * 0.3) * hgt * ${(strength * 0.5).toFixed(3)};`,
      );
  };
  return mat;
}

/** Mata de hierba: varias briznas triangulares, oscuras en la base y claras en la punta. */
function tuftGeometry(blades = 6) {
  const pos = [];
  const col = [];
  for (let b = 0; b < blades; b++) {
    const ang = (b / blades) * Math.PI * 2 + Math.random() * 0.6;
    const lean = rand(0.08, 0.22);
    const hgt = rand(0.32, 0.6);
    const wdt = rand(0.05, 0.08);
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const px = -dz * wdt;
    const pz = dx * wdt;
    const ox = dx * rand(0, 0.12);
    const oz = dz * rand(0, 0.12);
    pos.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, ox + dx * lean, hgt, oz + dz * lean);
    col.push(0.68, 0.74, 0.62, 0.68, 0.74, 0.62, 1.2, 1.25, 1.08);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  g.computeVertexNormals();
  // Normales hacia arriba: la hierba se ilumina como el suelo, sin caras negras
  const n = g.getAttribute("normal");
  for (let k = 0; k < n.count; k++) {
    n.setXYZ(k, 0, 1, 0);
  }
  return g;
}

/** Flor: cinco pétalos planos alrededor de un centro amarillo, sobre un tallo corto. */
function flowerGeometry() {
  const pos = [];
  const col = [];
  const y = 0.2;
  // Tallo
  pos.push(-0.012, 0, 0, 0.012, 0, 0, 0, y, 0);
  col.push(0.3, 0.6, 0.3, 0.3, 0.6, 0.3, 0.3, 0.6, 0.3);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const a1 = a - 0.42;
    const a2 = a + 0.42;
    pos.push(0, y, 0, Math.cos(a1) * 0.1, y + 0.02, Math.sin(a1) * 0.1, Math.cos(a2) * 0.1, y + 0.02, Math.sin(a2) * 0.1);
    col.push(1.4, 1.3, 0.5, 1, 1, 1, 1, 1, 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  const n = new Float32Array(pos.length);
  for (let k = 0; k < n.length; k += 3) {
    n[k + 1] = 1;
  }
  g.setAttribute("normal", new BufferAttribute(n, 3));
  return g;
}

/**
 * Duplica cada triángulo con la cara al revés: así las briznas se ven por los dos lados
 * con la normal hacia arriba (con DoubleSide la cara trasera saldría negra).
 */
function twoSided(g) {
  const p = g.getAttribute("position").array;
  const c = g.getAttribute("color").array;
  const n = g.getAttribute("normal").array;
  const flip = (a) => {
    const out = new Float32Array(a.length * 2);
    out.set(a);
    for (let t = 0; t < a.length; t += 9) {
      out.set(a.subarray(t, t + 3), a.length + t);
      out.set(a.subarray(t + 6, t + 9), a.length + t + 3);
      out.set(a.subarray(t + 3, t + 6), a.length + t + 6);
    }
    return out;
  };
  const r = new BufferGeometry();
  r.setAttribute("position", new BufferAttribute(flip(p), 3));
  r.setAttribute("color", new BufferAttribute(flip(c), 3));
  r.setAttribute("normal", new BufferAttribute(flip(n), 3));
  g.dispose();
  return r;
}

const dummy = new Object3D();
const tmpColor = new Color();

/** Crea un InstancedMesh a partir de una lista de { x, y, z, s, sy?, ry?, rx?, rz?, color? }. */
function instanced(geo, mat, items) {
  if (!items.length) {
    if (!isSharedGeometry(geo)) {
      geo.dispose();
    }
    return null;
  }
  const mesh = new InstancedMesh(geo, mat, items.length);
  items.forEach((it, k) => {
    dummy.position.set(it.x, it.y ?? 0, it.z);
    dummy.rotation.set(it.rx ?? 0, it.ry ?? Math.random() * Math.PI * 2, it.rz ?? 0);
    dummy.scale.set(it.sx ?? it.s ?? 1, it.sy ?? it.s ?? 1, it.sz ?? it.s ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(k, dummy.matrix);
    if (it.color !== undefined) {
      mesh.setColorAt(k, tmpColor.set(it.color));
    }
  });
  mesh.frustumCulled = false;
  return mesh;
}

const pick = (arr) => arr[(Math.random() * arr.length) | 0];

const shade = (hex, k) => tmpColor.set(hex).multiplyScalar(k).getHex();

const rgbHex = ([r, g, b]) => (r << 16) | (g << 8) | b;

export function buildDecor(lvl, theme, { walls, width, depth }) {
  const { group } = lvl;
  const { w, h, terrain } = lvl;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? T_BLOCK : terrain[y * w + x]);
  const cellX = (x) => lvl.ox + (x + 0.5) * TILE;
  const cellZ = (y) => lvl.oz + (y + 0.5) * TILE;
  const quality = IS_TOUCH ? 0.6 : 1;
  const spawnSafe = (x, z) => Math.hypot(x - lvl.spawn.x, z - lvl.spawn.z) > 1.4;

  const tufts = [];
  const flowers = [];
  const pebbles = [];
  const bushes = [];
  const lily = [];
  const reeds = [];
  const ripples = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = at(x, y);
      const px = cellX(x);
      const pz = cellZ(y);
      if (t === T_GRASS || t === T_RUBBLE) {
        const n = Math.round(rand(2, 5) * quality * (t === T_RUBBLE ? 0.5 : 1));
        for (let k = 0; k < n; k++) {
          const tx = px + rand(-0.95, 0.95);
          const tz = pz + rand(-0.95, 0.95);
          if (!spawnSafe(tx, tz)) {
            continue;
          }
          tufts.push({
            x: tx,
            z: tz,
            s: rand(0.7, 1.35),
            color: shade(rgbHex(theme.grass), rand(0.85, 1.2)),
          });
        }
        if (Math.random() < 0.45) {
          const fx = px + rand(-0.8, 0.8);
          const fz = pz + rand(-0.8, 0.8);
          const color = pick(theme.flowers);
          for (let k = 0; k < (Math.random() < 0.5 ? 1 : 3); k++) {
            flowers.push({ x: fx + rand(-0.25, 0.25), z: fz + rand(-0.25, 0.25), s: rand(0.8, 1.3), color });
          }
        }
        if (Math.random() < 0.12) {
          pebbles.push({
            x: px + rand(-0.8, 0.8),
            z: pz + rand(-0.8, 0.8),
            s: rand(0.1, 0.2),
            sy: rand(0.06, 0.12),
            color: shade(rgbHex(theme.stone), rand(0.75, 1)),
          });
        }
      } else if (t === T_PATH) {
        // Hierbajos entre las losas
        if (Math.random() < 0.35) {
          tufts.push({
            x: px + rand(-0.9, 0.9),
            z: pz + rand(-0.9, 0.9),
            s: rand(0.45, 0.7),
            color: shade(rgbHex(theme.grass), rand(0.9, 1.15)),
          });
        }
      } else if (t === T_WATER) {
        let edge = false;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          if (at(x + dx, y + dy) !== T_WATER) {
            edge = true;
            if (!theme.liquidGlow && !theme.frozen && Math.random() < 0.6) {
              // Juncos en la orilla
              const ex = px + dx * rand(0.6, 0.95) + rand(-0.4, 0.4) * (dy ? 1 : 0);
              const ez = pz + dy * rand(0.6, 0.95) + rand(-0.4, 0.4) * (dx ? 1 : 0);
              for (let k = 0; k < 3; k++) {
                reeds.push({
                  x: ex + rand(-0.15, 0.15),
                  z: ez + rand(-0.15, 0.15),
                  s: rand(0.8, 1.3),
                  rx: rand(-0.15, 0.15),
                  rz: rand(-0.15, 0.15),
                  color: shade(rgbHex(theme.grass), rand(1.0, 1.35)),
                });
              }
            }
          }
        }
        if (!theme.liquidGlow && !theme.frozen && Math.random() < 0.45) {
          lily.push({
            x: px + rand(-0.5, 0.5),
            y: 0.03,
            z: pz + rand(-0.5, 0.5),
            s: rand(0.22, 0.34),
            rx: -Math.PI / 2,
            rz: rand(0, 6.28),
            ry: 0,
            color: shade(0x4fa83a, rand(0.85, 1.1)),
          });
        }
        if (!theme.frozen && (!edge || Math.random() < 0.4)) {
          ripples.push({ x: px + rand(-0.4, 0.4), z: pz + rand(-0.4, 0.4) });
        }
      }
    }
  }

  // Piedras y arbustos apoyados en los muros interiores (sobresalen poco hacia el pasillo)
  for (const p of walls) {
    if (Math.random() < 0.35) {
      bushes.push({
        x: p.x + rand(-0.9, 0.9),
        y: rand(0.1, 0.4),
        z: p.z + rand(-0.9, 0.9),
        s: rand(0.55, 0.85),
        sy: rand(0.45, 0.7),
        color: shade(pick(theme.foliage), rand(0.85, 1.1)),
      });
    }
  }

  const halfW = width / 2;
  const halfD = depth / 2;
  const mossCaps = [];
  const moss = rgbHex(theme.grassDark.map((v) => Math.min(255, v * 1.15) | 0));
  // Musgo y matas sobre los muros interiores
  for (const p of walls) {
    if (Math.random() < 0.7) {
      mossCaps.push({
        x: p.x + rand(-0.5, 0.5),
        y: 2.5,
        z: p.z + rand(-0.5, 0.5),
        s: rand(0.5, 0.8),
        sy: rand(0.15, 0.3),
        color: shade(moss, rand(0.85, 1.15)),
      });
    }
    for (let k = 0; k < 2; k++) {
      tufts.push({
        x: p.x + rand(-0.8, 0.8),
        y: 2.48,
        z: p.z + rand(-0.8, 0.8),
        s: rand(0.7, 1.1),
        color: shade(rgbHex(theme.grass), rand(0.9, 1.2)),
      });
    }
  }
  // Musgo, matas y arbustos sobre la muralla exterior (fondo y laterales)
  const borderTop = (x, z, y) => {
    if (Math.random() < 0.5) {
      mossCaps.push({ x, y, z, s: rand(0.6, 1), sy: rand(0.15, 0.3), color: shade(moss, rand(0.85, 1.15)) });
    }
    if (Math.random() < 0.35) {
      bushes.push({ x, y: y + 0.2, z, s: rand(0.6, 0.95), sy: rand(0.5, 0.75), color: shade(pick(theme.foliage), rand(0.85, 1.1)) });
    }
    tufts.push({ x: x + rand(-0.6, 0.6), y: y - 0.02, z: z + rand(-0.6, 0.6), s: rand(0.8, 1.2), color: shade(rgbHex(theme.grass), rand(0.9, 1.2)) });
  };
  for (let x = -halfW - 1; x <= halfW + 1; x += 1.6) {
    borderTop(x + rand(-0.3, 0.3), lvl.oz - 1 + rand(-0.5, 0.5), 3.72);
    borderTop(x + rand(-0.3, 0.3), -lvl.oz + 1 + rand(-0.5, 0.5), 1.22);
  }
  for (const side of [-1, 1]) {
    for (let z = -halfD; z <= halfD; z += 1.6) {
      borderTop(side * (halfW + 1) + rand(-0.5, 0.5), z + rand(-0.3, 0.3), 3.72);
    }
  }
  // Arbustos al pie de la muralla, por dentro, en las casillas del borde que no son camino
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const edge = x === 0 || y === 0 || x === w - 1;
      if (!edge || at(x, y) !== T_GRASS || Math.random() > 0.45) {
        continue;
      }
      const px = cellX(x) + (x === 0 ? -0.75 : x === w - 1 ? 0.75 : rand(-0.6, 0.6));
      const pz = cellZ(y) + (y === 0 ? -0.75 : rand(-0.6, 0.6));
      bushes.push({ x: px, y: 0.15, z: pz, s: rand(0.5, 0.75), sy: rand(0.45, 0.65), color: shade(pick(theme.foliage), rand(0.85, 1.1)) });
    }
  }

  // ----- Fuera de los muros: césped, árboles y rocas -----
  const outerTex = makeOuterGrassTexture(theme);
  const OW = width + 90;
  const OD = depth + 90;
  outerTex.repeat.set(OW / 3, OD / 3);
  const outer = new Mesh(new PlaneGeometry(OW, OD), new MeshLambertMaterial({ map: outerTex }));
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.03;
  outer.receiveShadow = true;
  group.add(outer);

  const trunks = [];
  const canopies = [];
  const outerCones = [];
  const rocks = [];
  // Árboles de Tripo (si el modelo está cargado): menos cantidad, porque cada uno tiene más detalle
  const modelTrees = [];
  const maxModelTrees = IS_TOUCH ? 36 : 64;
  const nTrees = Math.round(
    (IS_TOUCH ? 70 : 110) * Math.min(1.3, (width + depth) / 68) * (theme.outerTrees ?? 1),
  );
  for (let k = 0; k < nTrees; k++) {
    // Reparte en una franja alrededor del nivel; por delante (sur) más lejos para no tapar la cámara
    const side = Math.random();
    let x;
    let z;
    if (side < 0.45) {
      x = rand(-halfW - 14, halfW + 14);
      z = lvl.oz - rand(3, 14);
    } else if (side < 0.9) {
      const s = Math.random() < 0.5 ? -1 : 1;
      x = s * (halfW + rand(3, 15));
      z = rand(-halfD - 10, halfD + 4);
    } else {
      x = rand(-halfW - 14, halfW + 14);
      z = -lvl.oz + rand(12, 18);
    }
    const s = rand(0.8, 1.35);
    if (theme.tree && theme.tree !== "round") {
      // Pinos, palmeras, cactus o árboles secos, con las mismas formas que los de dentro (props.js)
      const cactus = theme.tree === "cactus";
      trunks.push({
        x,
        y: (cactus ? 1.3 : 1.1) * s,
        z,
        s: cactus ? 2.4 * s : s,
        sy: cactus ? 1.3 * s : 1.1 * s,
        color: shade(cactus ? theme.foliage[0] : theme.trunk, rand(0.8, 1.1)),
      });
      const crown = [];
      const limbs = [];
      treeCrown(theme, x, z, s * 0.9, crown, outerCones, limbs);
      for (const it of crown) {
        canopies.push({ ...it, color: shade(it.color, it.k ?? 1) });
      }
      for (const it of limbs) {
        // Las ramas usan el cilindro fino de los troncos de fuera: algo más gruesas
        trunks.push({ ...it, s: it.s * 1.6, color: shade(it.color, it.k ?? 1) });
      }
      continue;
    }
    if (envModel("tree")) {
      if (modelTrees.length < maxModelTrees) {
        modelTrees.push({ x, y: 0, z, s: 4.6 * s, color: shade(pick(theme.foliage), rand(0.9, 1.1)) });
      }
      continue;
    }
    trunks.push({ x, y: 1 * s, z, s, color: shade(theme.trunk, rand(0.8, 1.1)) });
    const leaf = pick(theme.foliage);
    canopies.push({ x, y: 2.6 * s, z, s: s * rand(1, 1.25), sy: s * rand(0.85, 1.05), color: shade(leaf, rand(0.85, 1.1)) });
    canopies.push({
      x: x + rand(-0.6, 0.6),
      y: 3.5 * s,
      z: z + rand(-0.6, 0.6),
      s: s * rand(0.7, 0.85),
      color: shade(leaf, rand(1, 1.2)),
    });
  }
  for (let k = 0; k < (IS_TOUCH ? 30 : 50); k++) {
    const s = Math.random() < 0.5 ? -1 : 1;
    const x = Math.random() < 0.5 ? s * (halfW + rand(2, 12)) : rand(-halfW - 10, halfW + 10);
    const z = Math.abs(x) > halfW + 2 ? rand(-halfD - 8, halfD + 8) : lvl.oz - rand(2.5, 10);
    rocks.push({ x, y: 0.1, z, s: rand(0.4, 1.1), sy: rand(0.35, 0.8), color: shade(rgbHex(theme.stone), rand(0.65, 0.95)) });
  }
  // Más hierba fuera, junto a la muralla
  for (let k = 0; k < (IS_TOUCH ? 140 : 260); k++) {
    const s = Math.random() < 0.5 ? -1 : 1;
    const x = Math.random() < 0.5 ? s * (halfW + rand(2, 9)) : rand(-halfW - 8, halfW + 8);
    const z = Math.abs(x) > halfW + 2 ? rand(-halfD - 6, halfD + 3) : lvl.oz - rand(2, 8);
    tufts.push({ x, z, s: rand(0.9, 1.5), color: shade(rgbHex(theme.outer), rand(1.3, 1.8)) });
  }

  // ----- Mallas instanciadas -----
  const flat = { flatShading: true };
  const meshes = [
    instanced(twoSided(tuftGeometry()), windMaterial({ vertexColors: true }, 0.16), tufts),
    instanced(twoSided(flowerGeometry()), windMaterial({ vertexColors: true }, 0.12), flowers),
    envModel("bush")
      ? instanced(
          envModel("bush").geometry,
          envMaterial("bush"),
          // Arbusto de Tripo: misma huella que la bola procedural, apoyado en el suelo
          bushes.map((b) => {
            const k = (b.s * 2.1) / envModel("bush").size.x;
            return { ...b, y: Math.max(0, b.y - b.sy * 0.55), s: k, sy: k * rand(0.9, 1.15) };
          }),
        )
      : instanced(foliageGeometry(), paintedMaterial("leaf"), bushes),
    envModel("tree") ? instanced(envModel("tree").geometry, envMaterial("tree"), modelTrees) : null,
    envModel("bush")
      ? instanced(
          envModel("bush").geometry,
          envMaterial("bush"),
          mossCaps.map((b) => {
            const k = (b.s * 2) / envModel("bush").size.x;
            return { ...b, y: b.y - 0.05, s: k, sy: k * 0.45 };
          }),
        )
      : instanced(foliageGeometry(), paintedMaterial("leaf", {}, 0.2), mossCaps),
    instanced(rockGeometry(), paintedMaterial("rock", {}, 0.2), pebbles),
    instanced(rockGeometry(), paintedMaterial("rock"), rocks),
    instanced(trunkGeometry(0.18, 0.28, 2), paintedMaterial("bark", {}, 0.2), trunks),
    instanced(foliageGeometry(1.25), paintedMaterial("leaf"), canopies),
    instanced(coneGeometry(1.2, 2), paintedMaterial("leaf"), outerCones.map((c) => ({ ...c, color: shade(c.color, c.k ?? 1) }))),
    instanced(
      new ConeGeometry(0.035, 0.75, 4).translate(0, 0.37, 0),
      windMaterial({}, 0.12),
      reeds,
    ),
    instanced(new CircleGeometry(1, 7, 0.4, Math.PI * 2 - 0.5), new MeshLambertMaterial({ side: DoubleSide }), lily),
  ];
  for (const m of meshes) {
    if (m) {
      group.add(m);
    }
  }
  // Sombras de contacto bajo arbustos, árboles y rocas (siempre visibles, también en móvil)
  const treeW = envModel("tree") ? envModel("tree").size.x : 0;
  addBlobShadows(group, [
    ...bushes.filter((b) => b.y < 0.6).map((b) => ({ x: b.x, z: b.z, r: b.s * 1.2 })),
    ...modelTrees.map((t) => ({ x: t.x, z: t.z, r: t.s * treeW * 0.5 })),
    ...trunks.filter((t) => t.y < 1.8).map((t) => ({ x: t.x, z: t.z, r: 1.5 * t.s })),
    ...rocks.map((r) => ({ x: r.x, z: r.z, r: r.s * 0.9 })),
  ]);
  // Las hierbas actualizan el reloj del viento justo antes de dibujarse
  if (meshes[0]) {
    meshes[0].onBeforeRender = () => {
      time.value = performance.now() / 1000;
    };
  }

  // Flores de loto en algunos nenúfares
  const lotus = lily.filter(() => Math.random() < 0.35).map((l) => ({
    x: l.x + 0.05,
    y: 0.06,
    z: l.z + 0.05,
    s: 0.09,
    sy: 0.06,
    color: pick(theme.flowers),
  }));
  const lotusMesh = instanced(new IcosahedronGeometry(1, 0), new MeshLambertMaterial({ emissive: 0x222222 }), lotus);
  if (lotusMesh) {
    group.add(lotusMesh);
  }

  // Ondas que se expanden en el agua (o burbujas de lava)
  const rippleColor = new Color().setRGB(...theme.foam.map((v) => v / 255));
  const maxRipples = IS_TOUCH ? 6 : 10;
  const rippleSet = ripples.sort(() => Math.random() - 0.5).slice(0, maxRipples);
  if (rippleSet.length) {
    const geo = new RingGeometry(0.92, 1, 24);
    const rippleMeshes = rippleSet.map((r, k) => {
      const m = new Mesh(
        geo,
        new MeshBasicMaterial({
          color: rippleColor,
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
          blending: AdditiveBlending,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(r.x, 0.04, r.z);
      m.userData.phase = k / rippleSet.length;
      group.add(m);
      return m;
    });
    rippleMeshes[0].onBeforeRender = () => {
      const t = performance.now() / 1000;
      for (const m of rippleMeshes) {
        const f = (t * 0.35 + m.userData.phase) % 1;
        const s = 0.12 + f * 0.5;
        m.scale.set(s, s, s);
        m.material.opacity = 0.35 * (1 - f);
      }
    };
  }
}
