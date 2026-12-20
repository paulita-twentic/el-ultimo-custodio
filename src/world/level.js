/**
 * Construcción del nivel 3D a partir del mapa en texto, colisiones con muros y línea de visión.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Quaternion,
  RepeatWrapping,
  RingGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { glowMaterial, hemiLight, rimLight, scene, solidMaterial } from "../core/scene.js";
import { IS_TOUCH, TILE, clamp, rand } from "../core/utils.js";
import { buildDecor } from "./decor.js";
import { buildPathFloor } from "./floor.js";
import { addLightPools } from "./shadows.js";
import { envMaterial, envModel } from "./envModels.js";
import { isSharedGeometry, paintedMaterial } from "./painted.js";
import { buildProps } from "./props.js";
import { computeTerrain } from "./terrain.js";
import { makeFloorTexture, makeRuneTexture, makeWallTexture } from "./textures.js";

let currentLevel = null;

export const level = () => currentLevel;

export function buildLevel(rows, theme) {
  if (currentLevel) {
    scene.remove(currentLevel.group);
    currentLevel.group.traverse((obj) => {
      const x = obj;
      if (!isSharedGeometry(x.geometry)) {
        x.geometry?.dispose();
      }
      const mat = x.material;
      if (mat) {
        if (!mat.userData?.keepMap) {
          mat.map?.dispose();
        }
        mat.emissiveMap?.dispose();
        mat.dispose();
      }
    });
  }
  const cols = rows[0].length;
  const nrows = rows.length;
  const cellCenter = (col, row) => ({
    x: (-cols * TILE) / 2 + (col + 0.5) * TILE,
    z: (-nrows * TILE) / 2 + (row + 0.5) * TILE,
  });
  const lvl = {
    w: cols,
    h: nrows,
    ox: (-cols * TILE) / 2,
    oz: (-nrows * TILE) / 2,
    grid: new Uint8Array(cols * nrows),
    group: new Group(),
    theme: theme,
    glows: [],
    spawn: cellCenter(cols >> 1, nrows >> 1),
    portal: null,
  };
  const walls = [];
  const pillars = [];
  const crystals = [];
  const trees = [];
  const mushrooms = [];
  const braziers = [];
  const water = [];
  rows.forEach((line, row) =>
    [...line].forEach((ch, col) => {
      if (ch === "#") {
        walls.push(cellCenter(col, row));
      } else if (ch === "o") {
        pillars.push(cellCenter(col, row));
      } else if (ch === "c") {
        crystals.push(cellCenter(col, row));
      } else if (ch === "T") {
        trees.push(cellCenter(col, row));
      } else if (ch === "m") {
        mushrooms.push(cellCenter(col, row));
      } else if (ch === "v") {
        braziers.push(cellCenter(col, row));
      } else if (ch === "~") {
        water.push(row * cols + col);
      } else if (ch === "S") {
        lvl.spawn = cellCenter(col, row);
      } else if (ch === "P") {
        lvl.portal = cellCenter(col, row);
      }
      if ("#ocTmv".includes(ch)) {
        lvl.grid[row * cols + col] = 1;
      }
    }),
  );
  // Si el mapa no tiene portal ("P"), aparece donde empieza el héroe
  lvl.portal ??= { ...lvl.spawn };
  lvl.water = water;
  currentLevel = lvl;
  const nw = (lvl.nw = cols * 2);
  const nh = (lvl.nh = nrows * 2);
  const fine = new Uint8Array(nw * nh);
  for (let row = 0; row < nh; row++) {
    for (let x = 0; x < nw; x++) {
      fine[row * nw + x] = lvl.grid[(row >> 1) * cols + (x >> 1)];
    }
  }
  lvl.navs = [0, 1, 2].map((layer) => {
    if (!layer) {
      return fine;
    }
    const x = new Uint8Array(nw * nh);
    for (let row = 0; row < nh; row++) {
      for (let col = 0; col < nw; col++) {
        let blocked = 0;
        for (let IA = -layer; IA <= layer && !blocked; IA++) {
          for (let oA = -layer; oA <= layer && !blocked; oA++) {
            const lA = col + oA;
            const UA = row + IA;
            if (lA >= 0 && UA >= 0 && lA < nw && UA < nh && fine[UA * nw + lA]) {
              blocked = 1;
            }
          }
        }
        if (col < layer || row < layer || col >= nw - layer || row >= nh - layer) {
          blocked = 1;
        }
        x[row * nw + col] = blocked;
      }
    }
    return x;
  });
  lvl.flows = lvl.navs.map(() => new Int16Array(nw * nh));
  lvl.q = new Int32Array(nw * nh);
  lvl.nav = lvl.navs[0];
  lvl.flow = lvl.flows[0];
  const group = lvl.group;
  const width = cols * TILE;
  const depth = nrows * TILE;
  computeTerrain(lvl);
  // Losas de piedra de Tripo sobre los caminos (si el modelo está); el lienzo deja solo el lecho de tierra
  const floorModel = envModel("floor");
  const floorTex = makeFloorTexture(lvl, theme, { slabs3d: !!floorModel });
  const floor = new Mesh(
    new PlaneGeometry(width, depth),
    new MeshLambertMaterial(
      floorTex.emissive
        ? { map: floorTex.map, emissiveMap: floorTex.emissive, emissive: 0xffffff, emissiveIntensity: 0.7 }
        : { map: floorTex.map },
    ),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  const wallMat = new MeshLambertMaterial({
    color: theme.wall,
    map: makeWallTexture(theme),
  });
  const topMat = paintedMaterial("stone", { color: theme.top }, 0.25);
  // Ribete dorado bajo la corona de muros y pilares, como los adornos de la túnica de la maga
  const trimMat = new MeshLambertMaterial({ color: theme.trim ?? 0xd9a441, emissive: theme.trim ?? 0xd9a441, emissiveIntensity: 0.25 });
  // Material con la textura repetida a escala, para las piezas largas (la muralla exterior)
  const tiled = (mat, rx, ry) => {
    const m = mat.clone();
    m.map = mat.map.clone();
    m.map.repeat.set(rx, ry);
    m.map.wrapS = m.map.wrapT = RepeatWrapping;
    m.map.needsUpdate = true;
    m.userData.keepMap = false;
    m.onBeforeCompile = mat.onBeforeCompile;
    m.customProgramCacheKey = mat.customProgramCacheKey;
    return m;
  };
  const mtx = new Matrix4();
  // Bloques de muro de Tripo: uno por casilla, con la piedra teñida por el tema y giros de 90° para variar
  const wallModel = envModel("wall");
  const wallTint = new Color(theme.wall);
  const placeModels = (key, items, shadows) => {
    const model = envModel(key);
    const mesh = new InstancedMesh(model.geometry, envMaterial(key), items.length);
    const q = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const eul = new Euler();
    items.forEach((it, k) => {
      if (it.rx || it.rz) {
        eul.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0);
        q.setFromEuler(eul);
      } else {
        q.setFromAxisAngle(up, it.ry ?? 0);
      }
      mtx.compose(new Vector3(it.x, it.y ?? 0, it.z), q, new Vector3(it.sx, it.sy, it.sz));
      mesh.setMatrixAt(k, mtx);
      mesh.setColorAt(k, it.color ?? wallTint);
    });
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  if (floorModel) {
    buildPathFloor(lvl, theme, group);
    // Los círculos rúnicos de entrada y salida van encima de las losas
    const runeTex = makeRuneTexture(theme);
    for (const p of [lvl.spawn, lvl.portal]) {
      const rune = new Mesh(
        new PlaneGeometry(TILE * 2.4, TILE * 2.4),
        new MeshLambertMaterial({ map: runeTex, transparent: true, depthWrite: false, emissive: 0xffffff, emissiveMap: runeTex, emissiveIntensity: 0.6 }),
      );
      rune.rotation.x = -Math.PI / 2;
      rune.position.set(p.x, 0.08, p.z);
      rune.renderOrder = 1;
      group.add(rune);
    }
  }
  const wallBlock = (x, z, h, ry = (Math.floor(Math.random() * 4) * Math.PI) / 2, w = TILE) => {
    const turned = Math.round(ry / (Math.PI / 2)) % 2 === 1;
    const sx = (w * 1.04) / (turned ? wallModel.size.z : wallModel.size.x);
    const sz = (TILE * 1.04) / (turned ? wallModel.size.x : wallModel.size.z);
    return { x, z, ry, sx: turned ? sz : sx, sy: h, sz: turned ? sx : sz };
  };
  if (walls.length && wallModel) {
    placeModels("wall", walls.map((p) => wallBlock(p.x, p.z, 2.5)), true);
  } else if (walls.length) {
    const wallMesh = new InstancedMesh(new BoxGeometry(TILE, 2.2, TILE), wallMat, walls.length);
    const x = new InstancedMesh(
      new BoxGeometry(TILE + 0.12, 0.3, TILE + 0.12),
      topMat,
      walls.length,
    );
    const trim = new InstancedMesh(new BoxGeometry(TILE + 0.16, 0.08, TILE + 0.16), trimMat, walls.length);
    walls.forEach((p, k) => {
      wallMesh.setMatrixAt(k, mtx.makeTranslation(p.x, 1.1, p.z));
      x.setMatrixAt(k, mtx.makeTranslation(p.x, 2.35, p.z));
      trim.setMatrixAt(k, mtx.makeTranslation(p.x, 2.17, p.z));
    });
    wallMesh.castShadow = wallMesh.receiveShadow = x.castShadow = true;
    group.add(wallMesh, x, trim);
  }
  const addBox = (w, h, d, px, py, pz, mat) => {
    const lA = new Mesh(new BoxGeometry(w, h, d), mat);
    lA.position.set(px, py, pz);
    lA.castShadow = lA.receiveShadow = true;
    group.add(lA);
    return lA;
  };
  // Muralla exterior hecha con los mismos bloques (fondo y laterales); la de delante, baja, sigue siendo una caja
  if (wallModel) {
    const border = [];
    for (let x = -width / 2 - 1; x <= width / 2 + 1.01; x += TILE) {
      border.push(wallBlock(x, lvl.oz - 1, 3.6));
    }
    for (const side of [-1, 1]) {
      for (let z = lvl.oz + 1; z < -lvl.oz; z += TILE) {
        border.push(wallBlock(side * (width / 2 + 1), z, 3.6));
      }
    }
    placeModels("wall", border, true);
  }
  const longWall = tiled(wallMat, (width + 4) / TILE, 3.4 / 2.2);
  const longTop = tiled(topMat, (width + 4) / TILE, 1);
  const lowWall = tiled(wallMat, (width + 4) / TILE, 1 / 2.2);
  const sideWall = tiled(wallMat, depth / TILE, 3.4 / 2.2);
  const sideTop = tiled(topMat, 1, depth / TILE);
  if (!wallModel) {
    addBox(width + 4, 3.4, TILE, 0, 1.7, lvl.oz - 1, longWall);
    addBox(width + 4.2, 0.35, TILE + 0.2, 0, 3.55, lvl.oz - 1, longTop);
    addBox(width + 4.25, 0.08, TILE + 0.25, 0, 3.36, lvl.oz - 1, trimMat);
  }
  addBox(width + 4, 1, TILE, 0, 0.5, -lvl.oz + 1, lowWall);
  addBox(width + 4.2, 0.25, TILE + 0.2, 0, 1.1, -lvl.oz + 1, longTop);
  addBox(width + 4.25, 0.07, TILE + 0.25, 0, 0.96, -lvl.oz + 1, trimMat);
  for (const side of wallModel ? [] : [-1, 1]) {
    addBox(TILE, 3.4, depth, side * (width / 2 + 1), 1.7, 0, sideWall);
    addBox(TILE + 0.2, 0.35, depth + 0.2, side * (width / 2 + 1), 3.55, 0, sideTop);
    addBox(TILE + 0.25, 0.08, depth + 0.25, side * (width / 2 + 1), 3.36, 0, trimMat);
  }
  const glowMat = solidMaterial(theme.glow, 2.2);
  const pillarModel = envModel("pillar");
  if (pillars.length && pillarModel) {
    placeModels(
      "pillar",
      pillars.map((p) => {
        // size is relative to height 1: keep the footprint within ~1.9 units.
        const w = Math.min(3.1, 1.9 / Math.max(pillarModel.size.x, pillarModel.size.z));
        return { x: p.x, z: p.z, ry: Math.random() * Math.PI * 2, sx: w, sy: 3.1, sz: w };
      }),
      true,
    );
  }
  for (const p of pillars) {
    if (pillarModel) {
      const gem = new Mesh(new OctahedronGeometry(0.42), glowMat);
      gem.position.set(p.x, 3.75, p.z);
      gem.scale.setScalar(0.7);
      group.add(gem);
      lvl.glows.push({ x: p.x, y: 3.75, z: p.z, mesh: gem });
      continue;
    }
    addBox(1.9, 0.5, 1.9, p.x, 0.25, p.z, topMat);
    addBox(1.7, 0.35, 1.7, p.x, 2.75, p.z, topMat);
    const x = new Mesh(new CylinderGeometry(0.7, 0.8, 2.2, 14), wallMat);
    x.position.set(p.x, 1.55, p.z);
    x.castShadow = true;
    group.add(x);
    for (const [ty, tr] of [
      [0.58, 0.83],
      [2.5, 0.74],
    ]) {
      const ring = new Mesh(new CylinderGeometry(tr, tr, 0.1, 14), trimMat);
      ring.position.set(p.x, ty, p.z);
      group.add(ring);
    }
    const gem = new Mesh(new OctahedronGeometry(0.42), glowMat);
    gem.position.set(p.x, 3.5, p.z);
    group.add(gem);
    lvl.glows.push({
      x: p.x,
      y: 3.5,
      z: p.z,
      mesh: gem,
    });
  }
  for (const p of crystals) {
    const x = new Mesh(new DodecahedronGeometry(0.95), solidMaterial(theme.wall));
    x.position.set(p.x, 0.35, p.z);
    x.scale.y = 0.6;
    x.castShadow = true;
    group.add(x);
    for (let k = 0; k < 4; k++) {
      const h = rand(1.4, 3);
      const spike = new Mesh(new ConeGeometry(rand(0.25, 0.42), h, 5), glowMat);
      spike.position.set(p.x + rand(-0.45, 0.45), h / 2 + 0.2, p.z + rand(-0.45, 0.45));
      spike.rotation.set(rand(-0.3, 0.3), rand(0, 3), rand(-0.3, 0.3));
      group.add(spike);
    }
    lvl.glows.push({
      x: p.x,
      y: 2,
      z: p.z,
    });
  }
  buildProps(lvl, theme, { trees, mushrooms, braziers, wallMat, topMat, glowMat });
  // Charcos de luz pintados bajo cada brillo: en móvil solo hay 2 luces reales
  addLightPools(group, lvl.glows, theme.glow);
  const maxLights = IS_TOUCH ? 2 : 4;
  const lightStep = Math.max(1, Math.ceil(lvl.glows.length / maxLights));
  for (let k = 0; k < lvl.glows.length; k += lightStep) {
    const x = lvl.glows[k];
    const light = new PointLight(theme.glow, 22, 14, 2);
    light.position.set(x.x + 1.4, 1.6, x.z + 1.4);
    group.add(light);
  }
  const MOTES = 140;
  const motePos = new Float32Array(MOTES * 3);
  for (let k = 0; k < MOTES; k++) {
    motePos[k * 3] = rand(-width / 2, width / 2);
    motePos[k * 3 + 1] = rand(0.4, 5);
    motePos[k * 3 + 2] = rand(-depth / 2, depth / 2);
  }
  const moteGeo = new BufferGeometry();
  moteGeo.setAttribute("position", new BufferAttribute(motePos, 3));
  // Luciérnagas de varios colores: el brillo del tema y los tonos propios del escenario
  const moteCols = new Float32Array(MOTES * 3);
  const palette = [theme.glow, ...(theme.motes ?? [])].map((c) => new Color(c));
  for (let k = 0; k < MOTES; k++) {
    palette[k % palette.length].toArray(moteCols, k * 3);
  }
  moteGeo.setAttribute("color", new BufferAttribute(moteCols, 3));
  lvl.motes = new Points(
    moteGeo,
    new PointsMaterial({
      vertexColors: true,
      size: 0.2,
      transparent: true,
      opacity: 0.75,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(lvl.motes);
  const portal = new Group();
  const torus = new Mesh(new TorusGeometry(1.25, 0.16, 8, 32), solidMaterial(0xf0d68a, 1.6));
  torus.position.y = 1.6;
  const disc = new Mesh(new CircleGeometry(1.15, 32), glowMaterial(theme.glow, 0.7, true));
  disc.position.y = 1.6;
  const ring = new Mesh(new RingGeometry(1.2, 1.5, 32), glowMaterial(0xf0d68a, 0.8, true));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  portal.add(torus, disc, ring);
  portal.position.set(lvl.portal.x, 0, lvl.portal.z);
  portal.visible = false;
  group.add(portal);
  lvl.portalMesh = portal;
  lvl.disc = disc;
  buildDecor(lvl, theme, { walls, width, depth });
  scene.add(group);
  scene.background.set(theme.bg);
  scene.fog.color.set(theme.bg);
  hemiLight.color.set(theme.sky);
  hemiLight.groundColor.set(theme.ground ?? 0x2a1c40);
  rimLight.color.set(theme.glow);
  return currentLevel;
}

export function isWall(x, z) {
  const lvl = level();
  const cx = Math.floor((x - lvl.ox) / TILE);
  const cz = Math.floor((z - lvl.oz) / TILE);
  return cx < 0 || cz < 0 || cx >= lvl.w || cz >= lvl.h || lvl.grid[cz * lvl.w + cx] === 1;
}

export function pushOutOfWalls(pos, r) {
  const lvl = level();
  pos.x = clamp(pos.x, lvl.ox + r, -lvl.ox - r);
  pos.z = clamp(pos.z, lvl.oz + r, -lvl.oz - r);
  for (let pass = 0; pass < 2; pass++) {
    const cx = Math.floor((pos.x - lvl.ox) / TILE);
    const cz = Math.floor((pos.z - lvl.oz) / TILE);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = cx + dx;
        const tz = cz + dz;
        if (tx < 0 || tz < 0 || tx >= lvl.w || tz >= lvl.h || !lvl.grid[tz * lvl.w + tx]) {
          continue;
        }
        const x0 = lvl.ox + tx * TILE;
        const z0 = lvl.oz + tz * TILE;
        const nearX = clamp(pos.x, x0, x0 + TILE);
        const nearZ = clamp(pos.z, z0, z0 + TILE);
        const offX = pos.x - nearX;
        const offZ = pos.z - nearZ;
        const d = Math.hypot(offX, offZ);
        if (!(d >= r)) {
          if (d > 1e-4) {
            pos.x = nearX + (offX / d) * r;
            pos.z = nearZ + (offZ / d) * r;
          } else {
            const dLeft = pos.x - x0;
            const dRight = x0 + TILE - pos.x;
            const dTop = pos.z - z0;
            const dBottom = z0 + TILE - pos.z;
            const minD = Math.min(dLeft, dRight, dTop, dBottom);
            if (minD === dLeft) {
              pos.x = x0 - r;
            } else if (minD === dRight) {
              pos.x = x0 + TILE + r;
            } else if (minD === dTop) {
              pos.z = z0 - r;
            } else {
              pos.z = z0 + TILE + r;
            }
          }
        }
      }
    }
  }
}

export function lineOfSight(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  const steps = Math.ceil(len / 0.5);
  for (let k = 1; k < steps; k++) {
    if (isWall(a.x + (dx * k) / steps, a.z + (dz * k) / steps)) {
      return false;
    }
  }
  return true;
}

export function wideLineOfSight(a, b, halfWidth) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  const ox = (-dz / len) * halfWidth;
  const oz = (dx / len) * halfWidth;
  return (
    lineOfSight(a, b) &&
    lineOfSight(
      {
        x: a.x + ox,
        z: a.z + oz,
      },
      {
        x: b.x + ox,
        z: b.z + oz,
      },
    ) &&
    lineOfSight(
      {
        x: a.x - ox,
        z: a.z - oz,
      },
      {
        x: b.x - ox,
        z: b.z - oz,
      },
    )
  );
}
