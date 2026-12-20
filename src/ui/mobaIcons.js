/**
 * Iconos de habilidad pintados con canvas (estilo ilustrado de los MOBA para móvil):
 * fondo con degradado y pinceladas, símbolo con relieve y brillo, viñeta y reflejo de cristal.
 * Se generan una vez por símbolo y se usan como imagen de fondo de los botones.
 */
const cache = new Map();
const S = 160;

// Paleta por símbolo: [fondo claro, fondo oscuro, brillo]
const PALETTE = {
  "✦": ["#3fd0ff", "#06243d", "#d8fbff"],
  "☄": ["#ff9a3a", "#3a0b05", "#fff0c0"],
  "➶": ["#4ff0c0", "#05302a", "#e0fff4"],
  "✺": ["#ffd24a", "#3a2405", "#fffbe0"],
  "❄": ["#9fe4ff", "#0a2440", "#ffffff"],
  "ϟ": ["#b88aff", "#1a0b3a", "#fff6a0"],
  "⛨": ["#6aa8ff", "#0b1838", "#ffe9a0"],
  "☁": ["#c07aff", "#1d0830", "#f0d8ff"],
};

function brushNoise(ctx, col, n) {
  for (let k = 0; k < n; k++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const a = Math.random() * Math.PI;
    const l = 10 + Math.random() * 26;
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.05 + Math.random() * 0.08;
    ctx.lineWidth = 3 + Math.random() * 6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function glowStroke(ctx, glow, width, draw) {
  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = 18;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = glow;
  ctx.lineWidth = width;
  draw();
  ctx.stroke();
  ctx.restore();
}

function star(ctx, cx, cy, r1, r2, n, rot = 0) {
  ctx.beginPath();
  for (let k = 0; k < n * 2; k++) {
    const r = k % 2 ? r2 : r1;
    const a = rot + (k / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
}

// Dibujos de cada símbolo (coordenadas en un lienzo de 160)
const ART = {
  "✦"(ctx, [hi, , gl]) {
    // Proyectil arcano: estrella de cuatro puntas con estela
    const g = ctx.createLinearGradient(20, 140, 80, 80);
    g.addColorStop(0, "rgba(63,208,255,0)");
    g.addColorStop(1, "rgba(160,240,255,.8)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(14, 150);
    ctx.lineTo(70, 72);
    ctx.lineTo(90, 92);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.shadowColor = hi;
    ctx.shadowBlur = 26;
    const sg = ctx.createRadialGradient(84, 76, 2, 84, 76, 50);
    sg.addColorStop(0, "#fff");
    sg.addColorStop(0.4, gl);
    sg.addColorStop(1, hi);
    ctx.fillStyle = sg;
    star(ctx, 84, 76, 54, 12, 4, Math.PI / 4);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#fff";
    star(ctx, 84, 76, 22, 6, 4);
    ctx.fill();
  },
  "☄"(ctx, [hi, , gl]) {
    // Meteoro: bola de fuego con cola
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k % 2 ? "rgba(255,90,20,.35)" : "rgba(255,200,60,.3)";
      ctx.beginPath();
      ctx.ellipse(60 - k * 6, 60 - k * 6, 60 - k * 4, 14 + k * 2, Math.PI / 4, 0, 7);
      ctx.fill();
    }
    ctx.save();
    ctx.shadowColor = hi;
    ctx.shadowBlur = 28;
    const g = ctx.createRadialGradient(98, 98, 4, 98, 98, 36);
    g.addColorStop(0, "#fffbe0");
    g.addColorStop(0.35, gl);
    g.addColorStop(0.7, hi);
    g.addColorStop(1, "#a02a08");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(98, 98, 34, 0, 7);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(90,20,5,.6)";
    ctx.beginPath();
    ctx.arc(108, 108, 9, 0, 7);
    ctx.arc(88, 112, 5, 0, 7);
    ctx.fill();
  },
  "➶"(ctx, [hi, , gl]) {
    // Salto: flecha con líneas de velocidad
    for (let k = 0; k < 4; k++) {
      glowStroke(ctx, "rgba(150,255,220,.6)", 4, () => {
        ctx.beginPath();
        ctx.moveTo(20, 62 + k * 16);
        ctx.lineTo(70 - k * 6, 62 + k * 16);
      });
    }
    ctx.save();
    ctx.shadowColor = hi;
    ctx.shadowBlur = 20;
    const g = ctx.createLinearGradient(50, 120, 140, 40);
    g.addColorStop(0, hi);
    g.addColorStop(1, gl);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(50, 118);
    ctx.lineTo(108, 60);
    ctx.lineTo(92, 50);
    ctx.lineTo(140, 30);
    ctx.lineTo(120, 78);
    ctx.lineTo(110, 66);
    ctx.lineTo(62, 128);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },
  "✺"(ctx, [hi, , gl]) {
    // Nova: sol de rayos
    ctx.save();
    ctx.shadowColor = hi;
    ctx.shadowBlur = 24;
    ctx.fillStyle = hi;
    star(ctx, 80, 80, 66, 30, 12);
    ctx.fill();
    ctx.fillStyle = gl;
    star(ctx, 80, 80, 44, 22, 12, 0.26);
    ctx.fill();
    ctx.restore();
    const g = ctx.createRadialGradient(80, 80, 2, 80, 80, 26);
    g.addColorStop(0, "#fff");
    g.addColorStop(1, "#ffcf3a");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(80, 80, 24, 0, 7);
    ctx.fill();
  },
  "❄"(ctx, [hi, , gl]) {
    // Lanza de hielo: copo con cristal
    glowStroke(ctx, gl, 8, () => {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const x = 80 + Math.cos(a) * 56;
        const y = 80 + Math.sin(a) * 56;
        ctx.moveTo(80, 80);
        ctx.lineTo(x, y);
        const bx = 80 + Math.cos(a) * 34;
        const by = 80 + Math.sin(a) * 34;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + 0.8) * 16, by + Math.sin(a + 0.8) * 16);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a - 0.8) * 16, by + Math.sin(a - 0.8) * 16);
      }
    });
    ctx.fillStyle = hi;
    star(ctx, 80, 80, 18, 8, 6);
    ctx.fill();
  },
  "ϟ"(ctx, [hi, , gl]) {
    // Cadena de rayos
    ctx.save();
    ctx.shadowColor = hi;
    ctx.shadowBlur = 26;
    ctx.fillStyle = gl;
    ctx.beginPath();
    ctx.moveTo(96, 14);
    ctx.lineTo(46, 88);
    ctx.lineTo(78, 88);
    ctx.lineTo(58, 148);
    ctx.lineTo(118, 64);
    ctx.lineTo(86, 64);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    glowStroke(ctx, "rgba(255,255,255,.9)", 3, () => {
      ctx.beginPath();
      ctx.moveTo(90, 26);
      ctx.lineTo(56, 82);
    });
  },
  "⛨"(ctx, [hi, , gl]) {
    // Escudo arcano
    ctx.save();
    ctx.shadowColor = hi;
    ctx.shadowBlur = 20;
    const g = ctx.createLinearGradient(40, 30, 120, 140);
    g.addColorStop(0, "#d8e8ff");
    g.addColorStop(0.5, hi);
    g.addColorStop(1, "#1b3a8a");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(80, 22);
    ctx.lineTo(128, 40);
    ctx.quadraticCurveTo(126, 112, 80, 140);
    ctx.quadraticCurveTo(34, 112, 32, 40);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = gl;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = gl;
    star(ctx, 80, 78, 22, 9, 4);
    ctx.fill();
  },
  "☁"(ctx, [hi, , gl]) {
    // Tormenta de almas: remolino
    for (let k = 0; k < 4; k++) {
      glowStroke(ctx, k % 2 ? hi : gl, 7 - k, () => {
        ctx.beginPath();
        ctx.arc(80, 82, 18 + k * 12, k, k + 4.2);
      });
    }
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(80, 82, 8, 0, 7);
    ctx.fill();
  },
};

export function abilityIcon(glyph) {
  if (cache.has(glyph)) {
    return cache.get(glyph);
  }
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const ctx = cv.getContext("2d");
  const pal = PALETTE[glyph] ?? ["#6ad0ff", "#0b1a2a", "#ffffff"];
  // Fondo: degradado radial, pinceladas y rayos suaves
  const bg = ctx.createRadialGradient(S * 0.55, S * 0.45, 4, S / 2, S / 2, S * 0.72);
  bg.addColorStop(0, pal[0]);
  bg.addColorStop(0.55, pal[1]);
  bg.addColorStop(1, "#02050a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);
  ctx.globalAlpha = 0.18;
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    ctx.fillStyle = k % 2 ? pal[0] : pal[2];
    ctx.beginPath();
    ctx.moveTo(S / 2, S / 2);
    ctx.arc(S / 2, S / 2, S, a, a + 0.18);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  brushNoise(ctx, pal[2], 40);
  // Símbolo
  const art = ART[glyph];
  if (art) {
    art(ctx, pal);
  } else {
    ctx.save();
    ctx.shadowColor = pal[0];
    ctx.shadowBlur = 20;
    ctx.fillStyle = pal[2];
    ctx.font = "bold 96px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(glyph, S / 2, S / 2 + 4);
    ctx.restore();
  }
  // Viñeta y reflejo de cristal en la parte de arriba
  const vg = ctx.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.72);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,.75)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, S, S);
  const gloss = ctx.createLinearGradient(0, 0, 0, S * 0.5);
  gloss.addColorStop(0, "rgba(255,255,255,.14)");
  gloss.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gloss;
  ctx.beginPath();
  ctx.ellipse(S / 2, S * 0.16, S * 0.42, S * 0.24, 0, 0, 7);
  ctx.fill();
  const url = cv.toDataURL("image/png");
  cache.set(glyph, url);
  return url;
}

/** Moneda de oro pintada (para el contador de oro). */
export function coinIcon() {
  if (cache.has("coin")) {
    return cache.get("coin");
  }
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const ctx = cv.getContext("2d");
  for (const [dx, dy] of [
    [-8, 6],
    [6, 2],
    [0, -6],
  ]) {
    const g = ctx.createRadialGradient(28 + dx, 26 + dy, 2, 32 + dx, 32 + dy, 18);
    g.addColorStop(0, "#fff6c0");
    g.addColorStop(0.5, "#f2c440");
    g.addColorStop(1, "#8a5a10");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(32 + dx, 32 + dy, 17, 15, 0, 0, 7);
    ctx.fill();
    ctx.strokeStyle = "#5a3a08";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#b07a18";
    ctx.font = "bold 14px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("C", 32 + dx, 33 + dy);
  }
  const url = cv.toDataURL("image/png");
  cache.set("coin", url);
  return url;
}
