/**
 * Texturas generadas por código: suelo pintado (césped, caminos de losas, agua o lava) y muros de piedra.
 */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { IS_TOUCH, TILE, rand } from "../core/utils.js";
import { T_BLOCK, T_GRASS, T_PATH, T_RUBBLE, T_WATER } from "./terrain.js";

const rgb = ([r, g, b], k = 1, a = 1) =>
  `rgba(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0},${a})`;

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const hexCss = (hex) => "#" + hex.toString(16).padStart(6, "0");

/** theme.moss: color del musgo [r, g, b]; null pinta hollín y grietas de brasa (escenarios de fuego). */
export function makeWallTexture(theme = {}) {
  const moss = theme.moss === undefined ? [70, 130, 50] : theme.moss;
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const ctx = cv.getContext("2d");
  // Juntas oscuras
  ctx.fillStyle = "#6a6458";
  ctx.fillRect(0, 0, S, S);
  // Sillares irregulares, de tonos cálidos y fríos variados
  for (let row = 0; row < 4; row++) {
    let x = row % 2 ? -rand(10, 30) : -rand(0, 12);
    while (x < S) {
      const w = rand(26, 46);
      const shade = rand(0.78, 1.05);
      const warm = rand(-10, 10);
      const base = [200 * shade + warm, 196 * shade, 184 * shade - warm];
      const grad = ctx.createLinearGradient(0, row * 32, 0, row * 32 + 32);
      grad.addColorStop(0, rgb(base, 1.12));
      grad.addColorStop(1, rgb(base, 0.86));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + 2, row * 32 + 2, w - 3, 28, 5);
      ctx.fill();
      // Grietas
      if (Math.random() < 0.3) {
        ctx.strokeStyle = "rgba(60,50,40,.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        let cx = x + rand(6, w - 6);
        let cy = row * 32 + 4;
        ctx.moveTo(cx, cy);
        for (let k = 0; k < 3; k++) {
          cx += rand(-5, 5);
          cy += rand(5, 9);
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
      x += w;
    }
  }
  if (moss) {
    // Musgo que cae desde arriba
    for (let k = 0; k < 26; k++) {
      const x = rand(0, S);
      const len = rand(6, 34);
      const grad = ctx.createLinearGradient(0, 0, 0, len);
      grad.addColorStop(0, rgb(moss, 1, 0.95));
      grad.addColorStop(1, rgb(moss, 1, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, 0, rand(4, 10), len, 0, 0, Math.PI);
      ctx.fill();
    }
    // Manchas de musgo en la base
    for (let k = 0; k < 10; k++) {
      ctx.fillStyle = rgb(moss, rand(1, 1.3), 0.5);
      ctx.beginPath();
      ctx.ellipse(rand(0, S), S - rand(0, 10), rand(6, 14), rand(3, 8), 0, 0, 7);
      ctx.fill();
    }
  } else {
    // Hollín que sube desde la base
    for (let k = 0; k < 18; k++) {
      const x = rand(0, S);
      const len = rand(16, 60);
      const grad = ctx.createLinearGradient(0, S, 0, S - len);
      grad.addColorStop(0, "rgba(30,22,20,.75)");
      grad.addColorStop(1, "rgba(30,22,20,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, S, rand(6, 14), len, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
    // Grietas con brasas
    ctx.strokeStyle = "rgba(255,120,40,.7)";
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 5; k++) {
      let cx = rand(0, S);
      let cy = rand(S * 0.4, S);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let j = 0; j < 4; j++) {
        cx += rand(-6, 6);
        cy += rand(-8, -3);
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Textura de césped que se repite, para el terreno de fuera de los muros. */
export function makeOuterGrassTexture(theme) {
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = rgb(theme.outer);
  ctx.fillRect(0, 0, S, S);
  for (let k = 0; k < 500; k++) {
    const x = rand(0, S);
    const y = rand(0, S);
    ctx.strokeStyle = rgb(theme.outer, rand(0.7, 1.4), 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rand(-2, 2), y - rand(3, 6));
    ctx.stroke();
  }
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}

/**
 * Suelo del nivel. Devuelve { map, emissive } (emissive solo si el líquido brilla, como la lava).
 */
export function makeFloorTexture(lvl, theme, opts = {}) {
  const PX = IS_TOUCH ? 44 : 56;
  const { w, h, terrain } = lvl;
  const cv = document.createElement("canvas");
  cv.width = w * PX;
  cv.height = h * PX;
  const ctx = cv.getContext("2d");
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? T_BLOCK : terrain[y * w + x]);
  const cx = (x) => (x + 0.5) * PX;

  // 1. Césped: base, manchas de luz/sombra y briznas
  ctx.fillStyle = rgb(theme.grass);
  ctx.fillRect(0, 0, cv.width, cv.height);
  for (let k = 0; k < w * h * 0.9; k++) {
    const x = rand(0, cv.width);
    const y = rand(0, cv.height);
    const r = rand(PX * 0.6, PX * 2.2);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const col = Math.random() < 0.5 ? theme.grassDark : theme.grassLight;
    grad.addColorStop(0, rgb(col, 1, 0.35));
    grad.addColorStop(1, rgb(col, 1, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const blades = (x0, y0, ww, hh, n) => {
    for (let k = 0; k < n; k++) {
      const x = x0 + rand(0, ww);
      const y = y0 + rand(0, hh);
      const t = Math.random();
      ctx.strokeStyle = rgb(t < 0.45 ? theme.grassDark : theme.grassLight, rand(0.95, 1.1), t < 0.45 ? 0.45 : 0.6);
      ctx.lineWidth = rand(1, 1.8);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + rand(-2, 2), y - 3, x + rand(-3, 3), y - rand(4, 8));
      ctx.stroke();
    }
  };
  blades(0, 0, cv.width, cv.height, w * h * (IS_TOUCH ? 16 : 24));
  // Pinceladas: trazos cortos y gruesos con la mano del pintor, como las texturas de Tripo
  ctx.lineCap = "round";
  for (let k = 0; k < w * h * (IS_TOUCH ? 7 : 10); k++) {
    const x = rand(0, cv.width);
    const y = rand(0, cv.height);
    const t = Math.random();
    const col = t < 0.4 ? theme.grassDark : t < 0.8 ? theme.grassLight : mix(theme.grassLight, [255, 236, 170], 0.35);
    ctx.strokeStyle = rgb(col, rand(0.9, 1.08), rand(0.12, 0.24));
    ctx.lineWidth = rand(PX * 0.06, PX * 0.13);
    const ang = rand(-0.9, -0.5);
    const len = rand(PX * 0.15, PX * 0.32);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(ang) * len * 0.5 + rand(-2, 2), y + Math.sin(ang) * len * 0.5 + rand(-2, 2), x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  // Manchas de sol (cálidas) y de sombra de nubes (frías)
  for (let k = 0; k < w * h * 0.06; k++) {
    const x = rand(0, cv.width);
    const y = rand(0, cv.height);
    const r = rand(PX * 1.5, PX * 3.5);
    const warm = Math.random() < 0.55;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const col = warm ? mix(theme.grassLight, [255, 230, 150], 0.4) : mix(theme.grassDark, [40, 60, 90], 0.3);
    grad.addColorStop(0, rgb(col, 1, warm ? 0.22 : 0.2));
    grad.addColorStop(1, rgb(col, 1, 0));
    ctx.fillStyle = grad;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.6, 1);
    ctx.translate(-x, -y);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  // Calvas de tierra con guijarros
  const dirt = mix(theme.stone, theme.grassDark, 0.45);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (at(x, y) !== T_GRASS || Math.random() > 0.05) {
        continue;
      }
      const px = (x + rand(0.2, 0.8)) * PX;
      const py = (y + rand(0.2, 0.8)) * PX;
      const r = rand(PX * 0.28, PX * 0.5);
      const grad = ctx.createRadialGradient(px, py, r * 0.2, px, py, r);
      grad.addColorStop(0, rgb(dirt, 0.75, 0.75));
      grad.addColorStop(0.7, rgb(dirt, 0.7, 0.45));
      grad.addColorStop(1, rgb(dirt, 0.7, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(px, py, r * 1.3, r, rand(0, 3), 0, 7);
      ctx.fill();
      for (let k = 0; k < 5; k++) {
        const gx = px + rand(-r, r);
        const gy = py + rand(-r * 0.7, r * 0.7);
        const gr = rand(1.2, 3);
        ctx.fillStyle = rgb(theme.stone, rand(0.75, 1.05), 0.9);
        ctx.beginPath();
        ctx.ellipse(gx, gy, gr * 1.3, gr, rand(0, 3), 0, 7);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,240,.35)";
        ctx.beginPath();
        ctx.arc(gx - gr * 0.3, gy - gr * 0.35, gr * 0.45, 0, 7);
        ctx.fill();
      }
    }
  }
  // Tréboles y hojitas
  for (let k = 0; k < w * h * 0.5; k++) {
    const x = rand(0, cv.width);
    const y = rand(0, cv.height);
    if (at((x / PX) | 0, (y / PX) | 0) !== T_GRASS) {
      continue;
    }
    const r = rand(1.6, 2.6);
    ctx.fillStyle = rgb(Math.random() < 0.6 ? theme.grassDark : theme.grassLight, rand(0.85, 1.05), 0.7);
    for (let l = 0; l < 3; l++) {
      const a = (l / 3) * Math.PI * 2 + rand(0, 1);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r, 0, 7);
      ctx.fill();
    }
  }
  // Grupos de flores (macizos) en lugar de solo flores sueltas
  for (let k = 0; k < w * h * 0.03; k++) {
    const gx = (((Math.random() * w) | 0) + 0.5) * PX;
    const gy = (((Math.random() * h) | 0) + 0.5) * PX;
    if (at((gx / PX) | 0, (gy / PX) | 0) !== T_GRASS) {
      continue;
    }
    const fc = theme.flowers[(Math.random() * theme.flowers.length) | 0];
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, PX * 0.6);
    grad.addColorStop(0, rgb(theme.grassDark, 0.9, 0.35));
    grad.addColorStop(1, rgb(theme.grassDark, 0.9, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(gx - PX * 0.6, gy - PX * 0.6, PX * 1.2, PX * 1.2);
    for (let f = 0; f < 14; f++) {
      const fx = gx + rand(-PX * 0.45, PX * 0.45);
      const fy = gy + rand(-PX * 0.35, PX * 0.35);
      const r = rand(1.6, 2.8);
      ctx.fillStyle = hexCss(fc);
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * r * 0.8, fy + Math.sin(a) * r * 0.8, r * 0.6, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,220,90,.95)";
      ctx.beginPath();
      ctx.arc(fx, fy, r * 0.4, 0, 7);
      ctx.fill();
    }
  }
  // Hojas caídas pintadas
  for (let k = 0; k < w * h * 0.25; k++) {
    const x = rand(0, cv.width);
    const y = rand(0, cv.height);
    if (at((x / PX) | 0, (y / PX) | 0) !== T_GRASS) {
      continue;
    }
    const c = theme.foliage[(Math.random() * theme.foliage.length) | 0];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand(0, 6.3));
    ctx.fillStyle = hexCss(c);
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, rand(3, 5), rand(1.5, 2.5), 0, 0, 7);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // Setas en corro, de vez en cuando
  for (let k = 0; k < Math.max(1, (w * h) / 220); k++) {
    const gx = rand(0, cv.width);
    const gy = rand(0, cv.height);
    if (at((gx / PX) | 0, (gy / PX) | 0) !== T_GRASS) {
      continue;
    }
    const R = rand(PX * 0.25, PX * 0.4);
    for (let m = 0; m < 9; m++) {
      const a = (m / 9) * Math.PI * 2 + rand(-0.15, 0.15);
      const mx = gx + Math.cos(a) * R;
      const my = gy + Math.sin(a) * R * 0.8;
      ctx.fillStyle = "rgba(30,25,15,.35)";
      ctx.beginPath();
      ctx.ellipse(mx + 1, my + 2, 3.2, 1.8, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = Math.random() < 0.5 ? "#d9534f" : "#e8c07a";
      ctx.beginPath();
      ctx.arc(mx, my, rand(2.2, 3.2), 0, 7);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,240,.85)";
      ctx.beginPath();
      ctx.arc(mx - 0.8, my - 0.8, 0.8, 0, 7);
      ctx.fill();
    }
  }
  ctx.lineCap = "butt";
  // Florecillas pintadas
  for (let k = 0; k < w * h * 0.8; k++) {
    const x = rand(0, cv.width);
    const y = rand(0, cv.height);
    if (at((x / PX) | 0, (y / PX) | 0) !== T_GRASS) {
      continue;
    }
    ctx.fillStyle = hexCss(theme.flowers[(Math.random() * theme.flowers.length) | 0]);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(x, y, rand(1.2, 2.4), 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 2. Sombra suave a los pies de muros y pilares
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (at(x, y) !== T_BLOCK) {
        continue;
      }
      const r = PX * 1.15;
      const grad = ctx.createRadialGradient(cx(x), cx(y), PX * 0.3, cx(x), cx(y), r);
      grad.addColorStop(0, "rgba(10,20,10,.55)");
      grad.addColorStop(1, "rgba(10,20,10,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(cx(x) - r, cx(y) - r, r * 2, r * 2);
    }
  }

  // 3. Caminos: lecho de tierra y losas irregulares
  const isPath = (x, y) => at(x, y) === T_PATH;
  ctx.fillStyle = rgb(mix(theme.stone, theme.grassDark, 0.25), 0.58);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isPath(x, y)) {
        continue;
      }
      ctx.beginPath();
      ctx.roundRect(x * PX - 3, y * PX - 3, PX + 6, PX + 6, PX * 0.3);
      ctx.fill();
    }
  }
  // Sombra suave donde la hierba toca el camino (las losas 3D quedan "encajadas")
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isPath(x, y)) {
        continue;
      }
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (at(x + dx, y + dy) !== T_GRASS && at(x + dx, y + dy) !== T_RUBBLE) {
          continue;
        }
        const d = PX * 0.22;
        const ex = dx > 0 ? (x + 1) * PX : dx < 0 ? x * PX - d : x * PX;
        const ey = dy > 0 ? (y + 1) * PX : dy < 0 ? y * PX - d : y * PX;
        const grad = dx
          ? ctx.createLinearGradient(dx > 0 ? ex : ex + d, 0, dx > 0 ? ex + d : ex, 0)
          : ctx.createLinearGradient(0, dy > 0 ? ey : ey + d, 0, dy > 0 ? ey + d : ey);
        grad.addColorStop(0, "rgba(20,25,15,.38)");
        grad.addColorStop(1, "rgba(20,25,15,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(ex, ey, dx ? d : PX, dy ? d : PX);
      }
    }
  }
  const slab = (x0, y0, sw, sh) => {
    const j = PX * 0.07;
    const pts = [
      [x0 + rand(0, j), y0 + rand(0, j)],
      [x0 + sw * 0.5 + rand(-j, j), y0 + rand(-j * 0.5, j)],
      [x0 + sw - rand(0, j), y0 + rand(0, j)],
      [x0 + sw - rand(0, j), y0 + sh - rand(0, j)],
      [x0 + sw * 0.5 + rand(-j, j), y0 + sh - rand(0, j)],
      [x0 + rand(0, j), y0 + sh - rand(0, j)],
    ];
    const shade = rand(0.82, 1.1);
    const tint = mix(theme.stone, theme.grassLight, rand(0, 0.12));
    const grad = ctx.createLinearGradient(x0, y0, x0 + sw, y0 + sh);
    grad.addColorStop(0, rgb(tint, shade * 1.1));
    grad.addColorStop(1, rgb(tint, shade * 0.88));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts) {
      ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(40,36,30,.3)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Brillo en el borde superior
    ctx.strokeStyle = "rgba(255,255,240,.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pts[0][0] + 2, pts[0][1] + 2);
    ctx.lineTo(pts[2][0] - 2, pts[2][1] + 2);
    ctx.stroke();
    // Grieta o musgo ocasional
    if (Math.random() < 0.25) {
      ctx.strokeStyle = "rgba(40,36,30,.4)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      let px = x0 + rand(sw * 0.2, sw * 0.8);
      let py = y0 + 3;
      ctx.moveTo(px, py);
      for (let k = 0; k < 3; k++) {
        px += rand(-5, 5);
        py += sh / 4;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    if (Math.random() < 0.3) {
      ctx.fillStyle = rgb(theme.grassDark, 1, 0.55);
      ctx.beginPath();
      ctx.ellipse(x0 + rand(0, sw), y0 + rand(0, sh), rand(3, 7), rand(2, 5), rand(0, 3), 0, 7);
      ctx.fill();
    }
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isPath(x, y) || opts.slabs3d) {
        continue;
      }
      const x0 = x * PX;
      const y0 = y * PX;
      const g = PX * 0.025;
      // Cada casilla se parte en 2-4 losas
      const split = Math.random();
      if (split < 0.35) {
        slab(x0 + g, y0 + g, PX - 2 * g, PX - 2 * g);
      } else if (split < 0.7) {
        const sx = PX * rand(0.4, 0.6);
        slab(x0 + g, y0 + g, sx - 2 * g, PX - 2 * g);
        slab(x0 + sx + g, y0 + g, PX - sx - 2 * g, PX - 2 * g);
      } else {
        const sx = PX * rand(0.4, 0.6);
        const sy = PX * rand(0.4, 0.6);
        slab(x0 + g, y0 + g, sx - 2 * g, sy - 2 * g);
        slab(x0 + sx + g, y0 + g, PX - sx - 2 * g, sy - 2 * g);
        slab(x0 + g, y0 + sy + g, PX * 0.5 - 2 * g, PX - sy - 2 * g);
        slab(x0 + PX * 0.5 + g, y0 + sy + g, PX * 0.5 - 2 * g, PX - sy - 2 * g);
      }
    }
  }
  // Losas sueltas y hundidas entre la hierba (ruinas)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (at(x, y) !== T_RUBBLE) {
        continue;
      }
      for (let k = 0; k < 1 + ((Math.random() * 2) | 0); k++) {
        const sw = PX * rand(0.3, 0.5);
        const sh = PX * rand(0.3, 0.5);
        const x0 = x * PX + rand(0, PX - sw);
        const y0 = y * PX + rand(0, PX - sh);
        ctx.fillStyle = "rgba(30,30,20,.35)";
        ctx.beginPath();
        ctx.roundRect(x0 - 2, y0 - 1, sw + 4, sh + 4, 4);
        ctx.fill();
        slab(x0, y0, sw, sh);
      }
      blades(x * PX, y * PX, PX, PX, 10);
    }
  }
  // Briznas que invaden los bordes del camino
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isPath(x, y)) {
        continue;
      }
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (at(x + dx, y + dy) !== T_GRASS) {
          continue;
        }
        const ex = dx > 0 ? (x + 1) * PX - 8 : dx < 0 ? x * PX : x * PX;
        const ey = dy > 0 ? (y + 1) * PX - 8 : dy < 0 ? y * PX : y * PX;
        blades(ex, ey, dx ? 8 : PX, dy ? 8 : PX, 16);
      }
    }
  }

  // 4. Agua (o lava): orilla, espuma y lámina con reflejos
  const water = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (at(x, y) === T_WATER) {
        water.push([x, y]);
      }
    }
  }
  const blob = (r, style, target = ctx) => {
    target.fillStyle = style;
    for (const [x, y] of water) {
      target.beginPath();
      target.arc(cx(x), cx(y), PX * r, 0, 7);
      target.fill();
      if (at(x + 1, y) === T_WATER) {
        target.fillRect(cx(x), cx(y) - PX * r, PX, PX * r * 2);
      }
      if (at(x, y + 1) === T_WATER) {
        target.fillRect(cx(x) - PX * r, cx(y), PX * r * 2, PX);
      }
    }
  };
  let emissive = null;
  if (water.length) {
    blob(0.86, rgb(theme.grassDark, 0.55));
    blob(0.74, theme.liquidGlow ? "rgba(60,30,20,1)" : rgb(mix(theme.stone, theme.grassDark, 0.5), 0.7));
    blob(0.64, rgb(theme.foam, 1, 0.9));
    blob(0.58, rgb(theme.liquid));
    // Más hondo en el centro del estanque
    for (const [x, y] of water) {
      let n = 0;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        n += at(x + dx, y + dy) === T_WATER ? 1 : 0;
      }
      if (n >= 3) {
        const r = PX * 0.9;
        const grad = ctx.createRadialGradient(cx(x), cx(y), 0, cx(x), cx(y), r);
        grad.addColorStop(0, rgb(theme.liquidDeep, 1, 0.9));
        grad.addColorStop(1, rgb(theme.liquidDeep, 1, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(cx(x) - r, cx(y) - r, r * 2, r * 2);
      }
      // Reflejos
      ctx.strokeStyle = rgb(theme.foam, 1, 0.45);
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 2; k++) {
        const rx = cx(x) + rand(-PX * 0.3, PX * 0.3);
        const ry = cx(y) + rand(-PX * 0.3, PX * 0.3);
        ctx.beginPath();
        ctx.ellipse(rx, ry, rand(5, 12), rand(2, 4), 0, rand(0, 1), rand(2, 3.5));
        ctx.stroke();
      }
    }
    if (theme.liquidGlow) {
      const ev = document.createElement("canvas");
      ev.width = cv.width;
      ev.height = cv.height;
      const ectx = ev.getContext("2d");
      ectx.fillStyle = "#000";
      ectx.fillRect(0, 0, ev.width, ev.height);
      blob(0.58, rgb(theme.liquidDeep, 1), ectx);
      emissive = new CanvasTexture(ev);
      emissive.colorSpace = SRGBColorSpace;
    }
  }

  // 5. Círculos rúnicos en la salida y en el portal
  const glowCss = hexCss(theme.glow);
  const drawRune = (x, y, r) => {
    ctx.save();
    ctx.shadowColor = glowCss;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = glowCss;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.78, 0, 7);
    ctx.stroke();
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(ang) * r * 0.78, y + Math.sin(ang) * r * 0.78);
      ctx.lineTo(x + Math.cos(ang + 0.5) * r, y + Math.sin(ang + 0.5) * r);
      ctx.stroke();
    }
    ctx.restore();
  };
  const toPx = (p) => [((p.x - lvl.ox) / TILE) * PX, ((p.z - lvl.oz) / TILE) * PX];
  if (!opts.slabs3d) {
    drawRune(...toPx(lvl.spawn), PX * 1.1);
    drawRune(...toPx(lvl.portal), PX * 1.1);
  }

  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return { map, emissive };
}

/** Círculo rúnico suelto (fondo transparente), para ponerlo encima de las losas 3D. */
export function makeRuneTexture(theme) {
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const ctx = cv.getContext("2d");
  const glowCss = hexCss(theme.glow);
  const x = S / 2;
  const r = S * 0.4;
  ctx.shadowColor = glowCss;
  ctx.shadowBlur = 8;
  ctx.strokeStyle = glowCss;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, x, r, 0, 7);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, x, r * 0.78, 0, 7);
  ctx.stroke();
  for (let k = 0; k < 12; k++) {
    const ang = (k / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * r * 0.78, x + Math.sin(ang) * r * 0.78);
    ctx.lineTo(x + Math.cos(ang + 0.5) * r, x + Math.sin(ang + 0.5) * r);
    ctx.stroke();
  }
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  return map;
}
