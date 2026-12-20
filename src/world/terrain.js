/**
 * Reparte el suelo de cada nivel en césped, caminos de piedra y estanques (o lava).
 * Es solo decorativo: no cambia por dónde se puede caminar.
 * Resultado: Uint8Array con un valor por casilla (ver T_*), guardado en lvl.terrain.
 */
import { TILE } from "../core/utils.js";

export const T_GRASS = 0;
export const T_PATH = 1;
export const T_WATER = 2;
export const T_BLOCK = 3;
// Losas sueltas sobre el césped, junto a muros y pilares
export const T_RUBBLE = 4;

const N4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function computeTerrain(lvl) {
  const { w, h, grid } = lvl;
  const t = new Uint8Array(w * h);
  const idx = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const toCell = (p) => ({
    x: Math.floor((p.x - lvl.ox) / TILE),
    y: Math.floor((p.z - lvl.oz) / TILE),
  });
  for (let k = 0; k < w * h; k++) {
    if (grid[k]) {
      t[k] = T_BLOCK;
    }
  }
  // Agua o lava dibujada en el mapa con "~" (las plazas y el camino pueden pasar por encima, como vados)
  for (const k of lvl.water ?? []) {
    t[k] = T_WATER;
  }
  const spawn = toCell(lvl.spawn);
  const portal = toCell(lvl.portal);

  // Plazas de piedra alrededor de la salida del héroe y del portal
  const plaza = (c, r) => {
    for (let y = c.y - r; y <= c.y + r; y++) {
      for (let x = c.x - r; x <= c.x + r; x++) {
        if (inside(x, y) && t[idx(x, y)] !== T_BLOCK && Math.hypot(x - c.x, y - c.y) <= r + 0.2) {
          t[idx(x, y)] = T_PATH;
        }
      }
    }
  };
  plaza(spawn, lvl.theme.plaza ?? 2);
  if (portal.x !== spawn.x || portal.y !== spawn.y) {
    plaza(portal, 2);
  }

  // Camino de losas de la salida al portal (búsqueda en anchura, un poco serpenteante)
  const prev = new Int32Array(w * h).fill(-1);
  const queue = [idx(spawn.x, spawn.y)];
  prev[queue[0]] = queue[0];
  for (let qi = 0; qi < queue.length; qi++) {
    const cur = queue[qi];
    const cx = cur % w;
    const cy = (cur / w) | 0;
    const dirs = N4.slice().sort(() => Math.random() - 0.5);
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!inside(nx, ny) || grid[idx(nx, ny)] || prev[idx(nx, ny)] !== -1) {
        continue;
      }
      prev[idx(nx, ny)] = cur;
      queue.push(idx(nx, ny));
    }
  }
  const goal = idx(portal.x, portal.y);
  if (prev[goal] !== -1) {
    let cur = goal;
    let side = Math.random() < 0.5 ? 1 : -1;
    let step = 0;
    while (cur !== prev[cur]) {
      t[cur] = T_PATH;
      const cx = cur % w;
      const cy = (cur / w) | 0;
      const next = prev[cur];
      // Ensancha el camino a dos casillas, cambiando de lado de vez en cuando
      const horizontal = Math.abs(next - cur) === 1;
      const wx = horizontal ? cx : cx + side;
      const wy = horizontal ? cy + side : cy;
      if (inside(wx, wy) && t[idx(wx, wy)] !== T_BLOCK) {
        t[idx(wx, wy)] = T_PATH;
      }
      if (++step % 7 === 0) {
        side = -side;
      }
      cur = next;
    }
  }

  // Losas sueltas junto a muros y pilares (ruinas)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (t[idx(x, y)] !== T_GRASS) {
        continue;
      }
      let nearBlock = false;
      for (const [dx, dy] of N4) {
        if (inside(x + dx, y + dy) && grid[idx(x + dx, y + dy)]) {
          nearBlock = true;
        }
      }
      if (nearBlock && Math.random() < 0.6) {
        t[idx(x, y)] = T_RUBBLE;
      }
    }
  }

  // Estanques: manchas que crecen en zonas de césped lejos de la salida y del portal
  const far = (x, y, c, d) => Math.hypot(x - c.x, y - c.y) > d;
  const candidates = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (t[idx(x, y)] === T_GRASS && far(x, y, spawn, 4) && far(x, y, portal, 4)) {
        candidates.push(idx(x, y));
      }
    }
  }
  const ponds = lvl.water?.length ? 0 : (lvl.theme.ponds ?? (w * h > 260 ? 2 : 1));
  const ponds_ = [];
  for (let p = 0; p < ponds && candidates.length; p++) {
    let seed = -1;
    for (let tries = 0; tries < 30 && seed < 0; tries++) {
      const c = candidates[(Math.random() * candidates.length) | 0];
      const cx = c % w;
      const cy = (c / w) | 0;
      // Separa los estanques entre sí
      if (t[c] === T_GRASS && ponds_.every((o) => Math.hypot(o.x - cx, o.y - cy) > 6)) {
        seed = c;
      }
    }
    if (seed < 0) {
      break;
    }
    ponds_.push({ x: seed % w, y: (seed / w) | 0 });
    const size = 7 + ((Math.random() * 7) | 0);
    const front = [seed];
    let grown = 0;
    while (front.length && grown < size) {
      const c = front.splice((Math.random() * front.length) | 0, 1)[0];
      if (t[c] !== T_GRASS) {
        continue;
      }
      const cx = c % w;
      const cy = (c / w) | 0;
      if (cx < 1 || cy < 1 || cx >= w - 1 || cy >= h - 1 || !far(cx, cy, spawn, 3.5) || !far(cx, cy, portal, 3.5)) {
        continue;
      }
      t[c] = T_WATER;
      grown++;
      for (const [dx, dy] of N4) {
        if (inside(cx + dx, cy + dy)) {
          front.push(idx(cx + dx, cy + dy));
        }
      }
    }
  }
  lvl.terrain = t;
  return t;
}
