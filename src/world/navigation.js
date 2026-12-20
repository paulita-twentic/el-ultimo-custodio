/**
 * Navegación de enemigos: campos de flujo (caminos hacia el héroe) y búsqueda de puntos libres.
 */
import { clamp, dist2D, rand } from "../core/utils.js";
import { isWall, level } from "./level.js";

export function updateFlowFields(target) {
  const lvl = level();
  const { nw: nw, nh: nh, q: queue } = lvl;
  const tx = clamp(Math.floor(target.x - lvl.ox), 0, nw - 1);
  const tz = clamp(Math.floor(target.z - lvl.oz), 0, nh - 1);
  lvl.navs.forEach((nav, layer) => {
    const flow = lvl.flows[layer];
    flow.fill(-1);
    let head = 0;
    let tail = 0;
    const seed = layer ? layer + 1 : 0;
    for (let dz = -seed; dz <= seed; dz++) {
      for (let z = -seed; z <= seed; z++) {
        const cx = tx + z;
        const cz = tz + dz;
        if (cx < 0 || cz < 0 || cx >= nw || cz >= nh) {
          continue;
        }
        const idx = cz * nw + cx;
        if (!((z || dz) && nav[idx])) {
          flow[idx] = Math.max(Math.abs(z), Math.abs(dz));
          queue[tail++] = idx;
        }
      }
    }
    for (; head < tail; ) {
      const cell = queue[head++];
      const z = cell % nw;
      const cz2 = (cell - z) / nw;
      const next = flow[cell] + 1;
      if (z > 0 && !nav[cell - 1] && flow[cell - 1] < 0) {
        flow[cell - 1] = next;
        queue[tail++] = cell - 1;
      }
      if (z < nw - 1 && !nav[cell + 1] && flow[cell + 1] < 0) {
        flow[cell + 1] = next;
        queue[tail++] = cell + 1;
      }
      if (cz2 > 0 && !nav[cell - nw] && flow[cell - nw] < 0) {
        flow[cell - nw] = next;
        queue[tail++] = cell - nw;
      }
      if (cz2 < nh - 1 && !nav[cell + nw] && flow[cell + nw] < 0) {
        flow[cell + nw] = next;
        queue[tail++] = cell + nw;
      }
    }
  });
}

export const navLayerForRadius = (r) => (r >= 1.5 ? 2 : r >= 0.9 ? 1 : 0);

export function flowDirection(from, target, out, layer = 0) {
  const lvl = level();
  const { nw: nw, nh: nh } = lvl;
  const nav = lvl.navs[layer];
  const flow = lvl.flows[layer];
  const cx = clamp(Math.floor(from.x - lvl.ox), 0, nw - 1);
  const cz = clamp(Math.floor(from.z - lvl.oz), 0, nh - 1);
  let best = flow[cz * nw + cx];
  if (best < 0) {
    best = 1e9;
  }
  let bx = -1;
  let bz = -1;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) {
        continue;
      }
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= nw || nz >= nh) {
        continue;
      }
      const val = flow[nz * nw + nx];
      if (!(val < 0 || val >= best || (dx && dz && (nav[cz * nw + nx] || nav[nz * nw + cx])))) {
        best = val;
        bx = nx;
        bz = nz;
      }
    }
  }
  if (bx < 0 && layer > 0 && flow[cz * nw + cx] < 0) {
    return flowDirection(from, target, out, 0);
  }
  let tx = target.x;
  let tz = target.z;
  if (bx >= 0) {
    tx = lvl.ox + bx + 0.5;
    tz = lvl.oz + bz + 0.5;
  }
  const dx = tx - from.x;
  const dz = tz - from.z;
  const len = Math.hypot(dx, dz) || 1;
  out.x = dx / len;
  out.z = dz / len;
}

export function randomFreeSpot(avoid, minDist, near, spread = 3.5) {
  const lvl = level();
  for (let k = 0; k < 80; k++) {
    const spot = near
      ? {
          x: near.x + rand(-spread, spread),
          z: near.z + rand(-spread, spread),
        }
      : {
          x: rand(lvl.ox + 1.5, -lvl.ox - 1.5),
          z: rand(lvl.oz + 1.5, -lvl.oz - 1.5),
        };
    if (!isWall(spot.x, spot.z) && dist2D(spot, avoid) > minDist) {
      return spot;
    }
  }
  return {
    ...lvl.portal,
  };
}
