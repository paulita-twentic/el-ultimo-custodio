/**
 * Círculos rúnicos brillantes dibujados en el suelo (pedestal de la vista previa, tormenta de
 * almas, escudo arcano). La textura se dibuja una vez en un lienzo, en blanco sobre transparente,
 * y cada círculo la tiñe con su color y la suma a la escena con mezcla aditiva.
 */
import { AdditiveBlending, CanvasTexture, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from "three";

const textures = {};

function drawRune(ctx, style) {
  const S = ctx.canvas.width;
  const c = S / 2;
  ctx.translate(c, c);
  ctx.strokeStyle = "#fff";
  ctx.fillStyle = "#fff";
  ctx.shadowColor = "#fff";
  ctx.shadowBlur = S * 0.012;
  const ring = (r, w, a = 1) => {
    ctx.globalAlpha = a;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  const R = S * 0.47;
  // Halo suave de fondo
  const halo = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R);
  halo.addColorStop(0, "rgba(255,255,255,0.1)");
  halo.addColorStop(0.75, "rgba(255,255,255,0.05)");
  halo.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ring(R, S * 0.012);
  ring(R * 0.93, S * 0.005, 0.8);
  // Marcas rúnicas entre los dos anillos exteriores
  ctx.globalAlpha = 0.9;
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.lineWidth = S * 0.004;
    ctx.beginPath();
    if (k % 4 === 0) {
      ctx.moveTo(0, -R * 0.93);
      ctx.lineTo(R * 0.025, -R * 0.965);
      ctx.lineTo(0, -R);
      ctx.lineTo(-R * 0.025, -R * 0.965);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.moveTo(0, -R * 0.945);
      ctx.lineTo(0, -R * (k % 2 ? 0.975 : 0.985));
      ctx.stroke();
    }
    ctx.restore();
  }
  ring(R * 0.72, S * 0.006, 0.75);
  if (style === "lotus") {
    // Pétalos de loto
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = S * 0.006;
    for (let k = 0; k < 8; k++) {
      ctx.save();
      ctx.rotate((k / 8) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, -R * 0.12);
      ctx.quadraticCurveTo(R * 0.2, -R * 0.42, 0, -R * 0.7);
      ctx.quadraticCurveTo(-R * 0.2, -R * 0.42, 0, -R * 0.12);
      ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.restore();
    }
  } else {
    // Estrella de ocho puntas entrelazada
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = S * 0.005;
    for (const off of [0, Math.PI / 8]) {
      ctx.beginPath();
      for (let k = 0; k <= 8; k++) {
        const a = off + (k * 3 * Math.PI * 2) / 8;
        const x = Math.sin(a) * R * 0.7;
        const y = -Math.cos(a) * R * 0.7;
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }
  ring(R * 0.28, S * 0.006, 0.9);
  ring(R * 0.12, S * 0.004, 0.7);
  // Destellos en forma de estrella de cuatro puntas
  ctx.globalAlpha = 1;
  const sparkle = (x, y, s) => {
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x, y, x + s * 0.35, y);
    ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s * 0.35, y);
    ctx.quadraticCurveTo(x, y, x, y - s);
    ctx.fill();
  };
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    sparkle(Math.sin(a) * R * 0.83, -Math.cos(a) * R * 0.83, R * 0.06);
  }
  sparkle(0, 0, R * 0.1);
}

export function runeTexture(style = "sigil") {
  if (!textures[style]) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    drawRune(canvas.getContext("2d"), style);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    textures[style] = tex;
  }
  return textures[style];
}

const PLANE = new PlaneGeometry(2, 2);

/** Círculo rúnico plano de radio "radius", tumbado en el suelo. */
export function runeDisc(radius, color, opacity = 0.9, style = "sigil") {
  const mesh = new Mesh(
    PLANE,
    new MeshBasicMaterial({
      map: runeTexture(style),
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.setScalar(radius);
  mesh.renderOrder = 2;
  mesh.userData.sharedGeo = true;
  return mesh;
}

// Destellos rúnicos: un círculo que crece, gira y se desvanece
const flashes = [];

export function runeFlash(scene, pos, color, radius, dur = 0.6, style = "sigil") {
  const mesh = runeDisc(radius * 0.4, color, 1, style);
  mesh.position.set(pos.x, 0.09, pos.z);
  scene.add(mesh);
  flashes.push({ mesh, scene, t: 0, dur, radius });
}

export function updateRuneFlashes(dt) {
  for (let k = flashes.length - 1; k >= 0; k--) {
    const f = flashes[k];
    f.t += dt;
    const p = Math.min(1, f.t / f.dur);
    f.mesh.scale.setScalar(f.radius * (0.4 + 0.6 * Math.sqrt(p)));
    f.mesh.rotation.z += dt * 2.5;
    f.mesh.material.opacity = 0.75 * (1 - p * p);
    if (p >= 1) {
      f.scene.remove(f.mesh);
      f.mesh.material.dispose();
      flashes.splice(k, 1);
    }
  }
}

export function clearRuneFlashes() {
  for (const f of flashes) {
    f.scene.remove(f.mesh);
    f.mesh.material.dispose();
  }
  flashes.length = 0;
}
