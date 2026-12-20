/**
 * Caminos de losas 3D (modelo "floor" de Tripo) con variedad: losas grandes de 2x2,
 * adoquines pequeños, losas rotas, baldosas con runas, y hojas caídas y guijarros por encima.
 */
import {
  CanvasTexture,
  Color,
  DodecahedronGeometry,
  DoubleSide,
  Euler,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from "three";
import { IS_TOUCH, TILE, rand } from "../core/utils.js";
import { envMaterial, envModel } from "./envModels.js";
import { T_GRASS, T_PATH } from "./terrain.js";

const pick = (arr) => arr[(Math.random() * arr.length) | 0];

/** Hoja blanca con nervio (se tiñe por instancia). */
function leafTexture() {
  const S = 64;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.moveTo(4, S / 2);
  ctx.quadraticCurveTo(S / 2, 6, S - 4, S / 2);
  ctx.quadraticCurveTo(S / 2, S - 6, 4, S / 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(6, S / 2);
  ctx.lineTo(S - 8, S / 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  for (let k = 1; k < 4; k++) {
    const x = (k / 4) * S;
    ctx.beginPath();
    ctx.moveTo(x, S / 2);
    ctx.lineTo(x + 7, S / 2 - 9);
    ctx.moveTo(x, S / 2);
    ctx.lineTo(x + 7, S / 2 + 9);
    ctx.stroke();
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Runas grabadas que brillan con el color del mundo. */
function glyphTexture(theme) {
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const ctx = cv.getContext("2d");
  const glow = "#" + theme.glow.toString(16).padStart(6, "0");
  ctx.strokeStyle = glow;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 6;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  const c = S / 2;
  ctx.beginPath();
  ctx.arc(c, c, S * 0.34, 0, 7);
  ctx.stroke();
  ctx.lineWidth = 3;
  // Un signo distinto en cada llamada
  const n = 3 + ((Math.random() * 3) | 0);
  ctx.beginPath();
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rand(0, 0.4);
    ctx.moveTo(c, c);
    ctx.lineTo(c + Math.cos(a) * S * 0.26, c + Math.sin(a) * S * 0.26);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c, c, S * 0.08, 0, 7);
  ctx.stroke();
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function buildPathFloor(lvl, theme, group) {
  const model = envModel("floor");
  if (!model) {
    return;
  }
  const { w, h, terrain } = lvl;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : terrain[y * w + x]);
  const isPath = (x, y) => at(x, y) === T_PATH;
  const cellX = (x) => lvl.ox + (x + 0.5) * TILE;
  const cellZ = (y) => lvl.oz + (y + 0.5) * TILE;
  const toSRGB = (c) => new Color().setRGB(...c.map((v) => v / 255), SRGBColorSpace);
  const stone = toSRGB(theme.stone);
  const mossy = toSRGB(theme.stone).lerp(toSRGB(theme.grassLight), 0.18);
  const dark = toSRGB(theme.stone).multiplyScalar(0.7);

  const slabs = [];
  const slab = (px, pz, size, tilt, sink, tint = stone, edge = false) => {
    const ry = (Math.floor(Math.random() * 4) * Math.PI) / 2 + rand(-0.06, 0.06) * (edge ? 2 : 1);
    const turned = Math.round(ry / (Math.PI / 2)) % 2 === 1;
    const fx = (TILE * size) / model.size.x;
    const fz = (TILE * size) / model.size.z;
    slabs.push({
      x: px,
      z: pz,
      y: -0.03 - rand(0, sink),
      ry,
      rx: rand(-tilt, tilt),
      rz: rand(-tilt, tilt),
      sx: turned ? fz : fx,
      sy: rand(0.075, 0.1) * Math.min(1.4, Math.max(0.7, size)),
      sz: turned ? fx : fz,
      color: tint.clone().multiplyScalar(rand(0.8, 1.1)),
    });
  };

  const taken = new Uint8Array(w * h);
  const runes = [];
  // 1. Losas grandes de 2x2 donde el camino es ancho
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const cells = [
        [x, y],
        [x + 1, y],
        [x, y + 1],
        [x + 1, y + 1],
      ];
      if (Math.random() > 0.2 || !cells.every(([cx, cy]) => isPath(cx, cy) && !taken[cy * w + cx])) {
        continue;
      }
      for (const [cx, cy] of cells) {
        taken[cy * w + cx] = 1;
      }
      slab(lvl.ox + (x + 1) * TILE, lvl.oz + (y + 1) * TILE, rand(1.94, 2.0), 0.008, 0.01, stone.clone().multiplyScalar(1.08));
    }
  }
  // 2. El resto, casilla a casilla
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isPath(x, y) || taken[y * w + x]) {
        continue;
      }
      const cx = cellX(x);
      const cz = cellZ(y);
      const edge = !(isPath(x + 1, y) && isPath(x - 1, y) && isPath(x, y + 1) && isPath(x, y - 1));
      const r = Math.random();
      if (r < 0.16) {
        // Cuatro adoquines
        const tint = Math.random() < 0.5 ? dark : stone;
        for (const [dx, dz] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ]) {
          slab(cx + dx * TILE * 0.25 + rand(-0.03, 0.03), cz + dz * TILE * 0.25 + rand(-0.03, 0.03), rand(0.44, 0.49), 0.04, 0.02, tint, edge);
        }
      } else if (r < 0.23) {
        // Losa rota: dos trozos sueltos y se ve la tierra entre ellos
        slab(cx - TILE * rand(0.18, 0.26), cz - TILE * rand(0.1, 0.25), rand(0.42, 0.5), 0.07, 0.03, stone, true);
        slab(cx + TILE * rand(0.15, 0.25), cz + TILE * rand(0.1, 0.22), rand(0.4, 0.5), 0.07, 0.03, mossy, true);
      } else if (edge) {
        slab(cx + rand(-0.06, 0.06) * TILE, cz + rand(-0.06, 0.06) * TILE, rand(0.86, 0.96), 0.035, 0.02, Math.random() < 0.35 ? mossy : stone, true);
      } else {
        slab(cx, cz, rand(0.97, 1.02), 0.012, 0.012, Math.random() < 0.2 ? mossy : stone);
        if (Math.random() < 0.06) {
          runes.push([cx, cz]);
        }
      }
    }
  }
  const mtx = new Matrix4();
  const q = new Quaternion();
  const eul = new Euler();
  const pos = new Vector3();
  const scl = new Vector3();
  if (slabs.length) {
    const mesh = new InstancedMesh(model.geometry, envMaterial("floor"), slabs.length);
    slabs.forEach((it, k) => {
      q.setFromEuler(eul.set(it.rx, it.ry, it.rz));
      mesh.setMatrixAt(k, mtx.compose(pos.set(it.x, it.y, it.z), q, scl.set(it.sx, it.sy, it.sz)));
      mesh.setColorAt(k, it.color);
    });
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // 3. Baldosas con runas grabadas que brillan
  if (runes.length) {
    const tex = glyphTexture(theme);
    const mat = new MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.8, transparent: true, depthWrite: false });
    for (const [x, z] of runes) {
      const m = new Mesh(new PlaneGeometry(TILE * 0.8, TILE * 0.8), mat);
      m.rotation.set(-Math.PI / 2, 0, rand(0, Math.PI * 2));
      m.position.set(x, 0.075, z);
      m.renderOrder = 1;
      group.add(m);
    }
  }

  // 4. Hojas caídas, más en los bordes del camino y sobre la hierba de alrededor
  const leaves = [];
  const leafColors = [...theme.foliage, ...theme.foliage, ...theme.flowers.slice(0, 2)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = at(x, y);
      const near = t === T_GRASS && (isPath(x + 1, y) || isPath(x - 1, y) || isPath(x, y + 1) || isPath(x, y - 1));
      const n = t === T_PATH ? (Math.random() < 0.45 ? 1 + ((Math.random() * 2) | 0) : 0) : near && Math.random() < 0.5 ? 2 : 0;
      for (let k = 0; k < n; k++) {
        leaves.push({ x: cellX(x) + rand(-0.45, 0.45) * TILE, z: cellZ(y) + rand(-0.45, 0.45) * TILE, y: t === T_PATH ? 0.085 : 0.03 });
      }
    }
  }
  const maxLeaves = IS_TOUCH ? 220 : 400;
  leaves.length = Math.min(leaves.length, maxLeaves);
  if (leaves.length) {
    const tex = leafTexture();
    const mat = new MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: DoubleSide });
    const mesh = new InstancedMesh(new PlaneGeometry(0.26, 0.17), mat, leaves.length);
    const col = new Color();
    leaves.forEach((l, k) => {
      q.setFromEuler(eul.set(-Math.PI / 2 + rand(-0.2, 0.2), rand(0, Math.PI * 2), 0, "YXZ"));
      const s = rand(0.7, 1.3);
      mesh.setMatrixAt(k, mtx.compose(pos.set(l.x, l.y, l.z), q, scl.set(s, s, s)));
      mesh.setColorAt(k, col.set(pick(leafColors)).multiplyScalar(rand(0.75, 1.05)));
    });
    group.add(mesh);
  }

  // 5. Guijarros sueltos en las juntas
  const pebbles = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isPath(x, y) || Math.random() > 0.35) {
        continue;
      }
      pebbles.push({ x: lvl.ox + (x + (Math.random() < 0.5 ? 0 : 1)) * TILE + rand(-0.08, 0.08), z: cellZ(y) + rand(-0.45, 0.45) * TILE });
    }
  }
  if (pebbles.length) {
    const mat = new MeshLambertMaterial({ color: 0xffffff });
    const mesh = new InstancedMesh(new DodecahedronGeometry(0.07, 0), mat, pebbles.length);
    const col = new Color();
    pebbles.forEach((p, k) => {
      q.setFromEuler(eul.set(rand(0, 3), rand(0, 3), rand(0, 3)));
      mesh.setMatrixAt(k, mtx.compose(pos.set(p.x, 0.05, p.z), q, scl.set(rand(0.7, 1.4), rand(0.4, 0.7), rand(0.7, 1.4))));
      mesh.setColorAt(k, col.copy(stone).multiplyScalar(rand(0.55, 0.95)));
    });
    group.add(mesh);
  }
}
