/**
 * HUD de estilo MOBA para móvil: barras de vida flotantes con nivel sobre el héroe y los enemigos,
 * y un minimapa arriba a la izquierda. Solo se usa con pantalla táctil (body.touch).
 */
import { Mesh, RingGeometry, Vector3 } from "three";
import { camera, glowMaterial, scene } from "../core/scene.js";
import { IS_TOUCH, TILE } from "../core/utils.js";
import { enemies } from "../game/enemies.js";
import { P } from "../game/progress.js";
import { G, hero } from "../game/state.js";
import { level } from "../world/level.js";
import { abilityIcon, coinIcon } from "./mobaIcons.js";
import { T_PATH, T_WATER } from "../world/terrain.js";

const v = new Vector3();
let layer = null;
let heroEl = null;
const pool = [];
let mini = null;
let miniCtx = null;
let miniBg = null;
let miniLevel = null;
let miniT = 0;
let targetRing = null;

function el(tag, cls, parent) {
  const e = document.createElement(tag);
  e.className = cls;
  parent?.appendChild(e);
  return e;
}

function makeBar(kind) {
  const root = el("div", "ub " + kind, layer);
  const badge = el("b", "ubl", root);
  const col = el("div", "ubc", root);
  const hp = el("div", "ubh", col);
  const fill = el("i", "", hp);
  const lag = el("s", "", hp);
  const mp = kind === "me" ? el("i", "", el("div", "ubm", col)) : null;
  return { root, badge, fill, lag, mp, shown: false, lvl: -1, seg: -1, hp };
}

function init() {
  layer = el("div", "", document.body);
  layer.id = "unitbars";
  heroEl = makeBar("me");
  mini = el("canvas", "", document.body);
  mini.id = "minimap";
  // Anillo rojo bajo el enemigo al que apunta el héroe
  targetRing = new Mesh(new RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2), glowMaterial(0xff4a3a, 0.85, true));
  targetRing.renderOrder = 3;
  targetRing.visible = false;
  scene.add(targetRing);
  mini.width = 300;
  mini.height = 224;
  miniCtx = mini.getContext("2d");
}

// Proyecta un punto del mundo a píxeles de pantalla; null si queda fuera
function toScreen(x, y, z) {
  v.set(x, y, z).project(camera);
  if (v.z > 1 || v.x < -1.2 || v.x > 1.2 || v.y < -1.2 || v.y > 1.2) {
    return null;
  }
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
}

function placeBar(b, holder, x, y, z, pct, lvl, maxHp, extra) {
  const p = toScreen(x, y, z);
  if (!p) {
    if (b.shown) {
      b.root.style.display = "none";
      b.shown = false;
    }
    return;
  }
  if (!b.shown) {
    b.root.style.display = "";
    b.shown = true;
  }
  b.root.style.transform = `translate(${p[0] | 0}px,${p[1] | 0}px)`;
  b.fill.style.width = pct * 100 + "%";
  // La barra "fantasma" baja despacio tras recibir daño
  holder.lagPct = Math.max(pct, (holder.lagPct ?? 1) - 0.012);
  b.lag.style.width = holder.lagPct * 100 + "%";
  if (b.lvl !== lvl) {
    b.badge.textContent = String(lvl);
    b.lvl = lvl;
  }
  // Una marca cada 100 de vida, como en los MOBA
  const seg = Math.max(2, Math.min(12, Math.round(maxHp / 100)));
  if (b.seg !== seg) {
    b.hp.style.setProperty("--seg", 100 / seg + "%");
    b.seg = seg;
  }
  if (extra !== undefined && b.mp) {
    b.mp.style.width = extra * 100 + "%";
  }
}

function drawMinimapBg(lvl) {
  const { w, h, grid, terrain } = lvl;
  miniBg = document.createElement("canvas");
  miniBg.width = mini.width;
  miniBg.height = mini.height;
  const ctx = miniBg.getContext("2d");
  const sx = mini.width / w;
  const sy = mini.height / h;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 1 : grid[y * w + x]);
  // Hierba con manchas
  ctx.fillStyle = "#2f5a34";
  ctx.fillRect(0, 0, mini.width, mini.height);
  for (let k = 0; k < 260; k++) {
    ctx.fillStyle = Math.random() < 0.5 ? "rgba(90,140,70,.25)" : "rgba(20,45,25,.3)";
    ctx.beginPath();
    ctx.arc(Math.random() * mini.width, Math.random() * mini.height, 3 + Math.random() * 9, 0, 7);
    ctx.fill();
  }
  // Agua y caminos
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = terrain?.[y * w + x];
      if (t === T_WATER) {
        ctx.fillStyle = "#3aa6c4";
      } else if (t === T_PATH) {
        ctx.fillStyle = (x + y) % 2 ? "#8c8a78" : "#7f7d6c";
      } else {
        continue;
      }
      ctx.fillRect(x * sx, y * sy, Math.ceil(sx), Math.ceil(sy));
    }
  }
  // Muros con relieve: sombra abajo a la derecha, cara superior más clara y borde iluminado
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (at(x, y) !== 1) {
        continue;
      }
      ctx.fillStyle = "rgba(0,0,0,.45)";
      ctx.fillRect(x * sx + 2, y * sy + 3, Math.ceil(sx), Math.ceil(sy));
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (at(x, y) !== 1) {
        continue;
      }
      ctx.fillStyle = "#3a3f47";
      ctx.fillRect(x * sx, y * sy, Math.ceil(sx), Math.ceil(sy));
      ctx.fillStyle = "#5b636d";
      ctx.fillRect(x * sx, y * sy, Math.ceil(sx), Math.ceil(sy * 0.55));
      ctx.fillStyle = "rgba(200,220,235,.35)";
      if (at(x, y - 1) !== 1) {
        ctx.fillRect(x * sx, y * sy, Math.ceil(sx), 2);
      }
      if (at(x - 1, y) !== 1) {
        ctx.fillRect(x * sx, y * sy, 2, Math.ceil(sy));
      }
    }
  }
  // Viñeta interior
  const vg = ctx.createRadialGradient(mini.width / 2, mini.height / 2, mini.height * 0.35, mini.width / 2, mini.height / 2, mini.width * 0.62);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,.55)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, mini.width, mini.height);
  miniLevel = lvl;
}

// Iconos pintados en los botones de habilidad y en el oro (se rehacen si cambia la habilidad)
function paintButtons() {
  for (let idx = 0; idx < 4; idx++) {
    const slot = document.getElementById("s" + idx);
    const glyph = slot?.querySelector(".ic")?.textContent;
    if (!slot || !glyph || slot.dataset.art === glyph) {
      continue;
    }
    slot.dataset.art = glyph;
    slot.style.backgroundImage = `url(${abilityIcon(glyph)})`;
  }
  const gold = document.getElementById("gold");
  if (gold && !gold.dataset.art) {
    gold.dataset.art = "1";
    gold.style.setProperty("--coin", `url(${coinIcon()})`);
    gold.firstChild.nodeType === 3 && (gold.firstChild.textContent = "");
  }
}

function drawMinimap() {
  const lvl = level();
  if (!lvl) {
    return;
  }
  if (miniLevel !== lvl) {
    drawMinimapBg(lvl);
  }
  const ctx = miniCtx;
  ctx.drawImage(miniBg, 0, 0);
  const sx = mini.width / (lvl.w * TILE);
  const sy = mini.height / (lvl.h * TILE);
  const px = (x) => (x - lvl.ox) * sx;
  const pz = (z) => (z - lvl.oz) * sy;
  // Portal (dorado) y enemigos (rojo; el jefe más grande)
  if (lvl.portal) {
    ctx.fillStyle = G.cleared ? "#ffd24a" : "#ffd24a66";
    ctx.beginPath();
    ctx.arc(px(lvl.portal.x), pz(lvl.portal.z), 8, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = "#ff4a4a";
  ctx.strokeStyle = "#2a0606";
  ctx.lineWidth = 2;
  for (const e of enemies) {
    ctx.beginPath();
    ctx.arc(px(e.pos.x), pz(e.pos.z), e.type === "boss" ? 9 : 5.5, 0, 7);
    ctx.fill();
    ctx.stroke();
  }
  // Héroe: punto cian con anillo
  const hx = px(hero.pos.x);
  const hz = pz(hero.pos.z);
  ctx.fillStyle = "#5ef0ff";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(hx, hz, 8, 0, 7);
  ctx.fill();
  ctx.stroke();
  // Lo que ve la cámara
  ctx.strokeStyle = "#ffffffaa";
  ctx.lineWidth = 2;
  ctx.strokeRect(hx - 15 * TILE * sx * 0.5, hz - 9 * TILE * sy * 0.5, 15 * TILE * sx, 9 * TILE * sy);
}

export function updateMobaHud(dt = 0.016) {
  if (!IS_TOUCH) {
    return;
  }
  if (!layer) {
    init();
  }
  const playing = G.mode === "play" || G.mode === "pause" || G.mode === "dead";
  layer.style.display = playing ? "" : "none";
  targetRing.visible = false;
  mini.style.display = playing ? "" : "none";
  if (!playing) {
    return;
  }
  paintButtons();
  const lvlN =
    G.run === "endless" ? Math.max(1, G.wave) : G.run === "practice" ? 1 : Math.max(1, Math.floor(G.levelIdx / 3) + 1);
  placeBar(heroEl, hero, hero.pos.x, 2.75, hero.pos.z, Math.max(0, hero.hp / hero.maxHp), P.heroLevel, hero.maxHp, hero.mana / hero.maxMana);
  const tgt = hero.target && enemies.includes(hero.target) ? hero.target : null;
  targetRing.visible = !!tgt;
  if (tgt) {
    targetRing.position.set(tgt.pos.x, 0.14, tgt.pos.z);
    const r = (tgt.r ?? 0.6) * 1.5;
    targetRing.scale.set(r, 1, r);
  }
  let k = 0;
  for (const e of enemies) {
    // Las barras 3D de siempre se ocultan: aquí se dibujan en la capa de la interfaz
    e.bar.visible = false;
    if (e.hp >= e.maxHp && !e.hitOnce) {
      continue;
    }
    e.hitOnce = true;
    const b = (pool[k] ??= makeBar(e.type === "boss" ? "foe boss" : "foe"));
    b.root.className = "ub " + (e.type === "boss" ? "foe boss" : "foe");
    placeBar(b, e, e.pos.x, (e.h ?? 1.6) + 0.9, e.pos.z, Math.max(0, e.hp / e.maxHp), lvlN + (e.type === "boss" ? 2 : 0), e.maxHp);
    k++;
  }
  for (let j = k; j < pool.length; j++) {
    if (pool[j].shown) {
      pool[j].root.style.display = "none";
      pool[j].shown = false;
    }
  }
  miniT -= dt;
  if (miniT <= 0 || miniLevel !== level()) {
    miniT = 0.1;
    drawMinimap();
  }
}
