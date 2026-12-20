/**
 * Estilo "pintado a mano", a juego con la maga: texturas de pinceladas, formas redondeadas con
 * sombreado suave (sin facetas) y un leve brillo en los bordes de cada objeto.
 * Todo se genera por código y se reutiliza entre niveles (texturas y geometrías en caché).
 */
import {
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  MeshLambertMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { IS_TOUCH, rand } from "../core/utils.js";
import { isEnvGeometry } from "./envModels.js";

const textures = {};

/**
 * Textura en escala de grises (se multiplica por el color de cada objeto):
 *  - "leaf": manchas de hojas con luz arriba y sombra abajo
 *  - "bark": vetas verticales
 *  - "rock": manchas suaves y alguna grieta
 *  - "stone": losas de la parte de arriba de los muros
 */
export function paintTexture(kind) {
  if (textures[kind]) {
    return textures[kind];
  }
  const S = IS_TOUCH ? 128 : 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const ctx = cv.getContext("2d");
  const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
  if (kind === "leaf") {
    ctx.fillStyle = grey(200);
    ctx.fillRect(0, 0, S, S);
    // Grupos de hojas: cada uno con su sombra y su luz, como pinceladas en forma de lágrima
    for (let k = 0; k < S * 3; k++) {
      const x = rand(0, S);
      const y = rand(0, S);
      const r = rand(S * 0.014, S * 0.038);
      const a = rand(-0.6, 0.6);
      ctx.fillStyle = grey(rand(125, 175), 0.45);
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.35, r, r * 0.6, a, 0, 7);
      ctx.fill();
      ctx.fillStyle = grey(rand(215, 255), 0.55);
      ctx.beginPath();
      ctx.ellipse(x - r * 0.15, y - r * 0.1, r * 0.7, r * 0.38, a, 0, 7);
      ctx.fill();
    }
  } else if (kind === "bark") {
    ctx.fillStyle = grey(190);
    ctx.fillRect(0, 0, S, S);
    for (let k = 0; k < S * 0.5; k++) {
      const x = rand(0, S);
      ctx.strokeStyle = grey(rand(110, 240), rand(0.35, 0.7));
      ctx.lineWidth = rand(1.5, 5);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + rand(-8, 8), S * 0.33, x + rand(-8, 8), S * 0.66, x + rand(-4, 4), S);
      ctx.stroke();
    }
  } else if (kind === "rock") {
    ctx.fillStyle = grey(205);
    ctx.fillRect(0, 0, S, S);
    for (let k = 0; k < 60; k++) {
      const x = rand(0, S);
      const y = rand(0, S);
      const r = rand(S * 0.05, S * 0.18);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const v = Math.random() < 0.5 ? rand(140, 180) : rand(225, 255);
      g.addColorStop(0, grey(v, 0.5));
      g.addColorStop(1, grey(v, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.strokeStyle = grey(110, 0.45);
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 8; k++) {
      let x = rand(0, S);
      let y = rand(0, S);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += rand(-12, 12);
        y += rand(4, 14);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else {
    // "stone": losas grandes con borde claro, para las coronas de los muros
    ctx.fillStyle = grey(150);
    ctx.fillRect(0, 0, S, S);
    const n = 2;
    const c = S / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = rand(200, 235);
        const g = ctx.createLinearGradient(x * c, y * c, x * c + c, y * c + c);
        g.addColorStop(0, grey(v + 15));
        g.addColorStop(1, grey(v - 25));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(x * c + 3, y * c + 3, c - 6, c - 6, c * 0.12);
        ctx.fill();
        ctx.strokeStyle = grey(255, 0.35);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x * c + 8, y * c + 6);
        ctx.lineTo(x * c + c - 8, y * c + 6);
        ctx.stroke();
      }
    }
  }
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.anisotropy = 4;
  textures[kind] = tex;
  return tex;
}

/**
 * Material pintado: Lambert con la textura de pinceladas y un brillo suave en los bordes
 * (contraluz cálido), que da el aspecto de ilustración de la maga.
 * Las texturas compartidas no se liberan al cambiar de nivel (userData.keepMap).
 */
export function paintedMaterial(kind, params = {}, rim = 0.35) {
  const { rimColor: rimHex, ...rest } = params;
  const mat = new MeshLambertMaterial({ map: paintTexture(kind), ...rest });
  mat.userData.keepMap = true;
  const rimColor = new Color(rimHex ?? 0xfff2d0).multiplyScalar(rim);
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.call(mat, shader, renderer);
    shader.uniforms.uRim = { value: rimColor };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uRim;")
      .replace(
        "#include <opaque_fragment>",
        `float rimF = 1.0 - max(dot(normalize(vViewPosition), normal), 0.0);
        outgoingLight += uRim * pow(rimF, 2.5) * diffuseColor.rgb * 2.0;
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `painted-${rim}`;
  return mat;
}

const geos = {};

/** Copa de árbol o arbusto: bola grumosa y redondeada (varios "racimos" de hojas), sin facetas. */
export function foliageGeometry(radius = 1) {
  const key = `foliage${radius}`;
  if (geos[key]) {
    return geos[key];
  }
  let g = new IcosahedronGeometry(1, IS_TOUCH ? 2 : 3);
  g.deleteAttribute("normal");
  g = mergeVertices(g);
  const p = g.getAttribute("position");
  // Bultos: suma de unas cuantas "bolas" alrededor de la esfera
  const lumps = [];
  for (let k = 0; k < 9; k++) {
    const t = rand(0, Math.PI * 2);
    const u = rand(-0.7, 1);
    const r = Math.sqrt(1 - u * u);
    lumps.push([Math.cos(t) * r, u, Math.sin(t) * r]);
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    let bump = 0;
    for (const [lx, ly, lz] of lumps) {
      const d = x * lx + y * ly + z * lz;
      bump += Math.max(0, d - 0.55) * 0.55;
    }
    // Base algo aplanada, como una copa vista desde arriba
    const k = 1 + bump;
    p.setXYZ(i, x * k * radius, y * k * radius * (y < 0 ? 0.75 : 1), z * k * radius);
  }
  g.computeVertexNormals();
  geos[key] = g;
  return g;
}

/** Roca redondeada e irregular, con sombreado suave. */
export function rockGeometry() {
  if (geos.rock) {
    return geos.rock;
  }
  let g = new IcosahedronGeometry(1, 1);
  g.deleteAttribute("normal");
  g = mergeVertices(g);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const k = rand(0.82, 1.12);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * (p.getY(i) < 0 ? 0.6 : 1), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  geos.rock = g;
  return g;
}

/** Tronco con más lados para que se vea redondo. */
export function trunkGeometry(rTop, rBottom, h) {
  const key = `trunk${rTop}-${rBottom}-${h}`;
  geos[key] ??= new CylinderGeometry(rTop, rBottom, h, IS_TOUCH ? 8 : 10);
  return geos[key];
}

/** Cono suave para los pinos. */
export function coneGeometry(r, h) {
  const key = `cone${r}-${h}`;
  geos[key] ??= new ConeGeometry(r, h, IS_TOUCH ? 10 : 14, 2);
  return geos[key];
}

/** Las geometrías en caché no se liberan al cambiar de nivel. */
export function isSharedGeometry(g) {
  return Object.values(geos).includes(g) || isEnvGeometry(g);
}
