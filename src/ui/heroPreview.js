/**
 * Vista previa 3D del mago en la pestaña Héroe del campamento.
 * Usa un renderizador propio y pequeño, que solo dibuja mientras su lienzo está en la página.
 * Se puede girar al mago arrastrando.
 */
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Points,
  PointsMaterial,
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  PointLight,
  Scene,
  WebGLRenderer,
} from "three";
import { HERO_HEIGHT, createCharacter, heroModelKey } from "../core/models.js";
import { MAGIC } from "../data/look.js";
import { runeDisc } from "../fx/runeCircle.js";
import { applyLook } from "../game/heroLook.js";

let preview = null;

// Punto luminoso redondo para las chispas
function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

function createPreview() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const canvas = renderer.domElement;
  canvas.className = "hero-canvas";
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 2.2, 7.4);
  camera.lookAt(0, 1.3, 0);
  const sun = new DirectionalLight(0xfff0d0, 2.6);
  sun.position.set(3, 6, 5);
  const rim = new DirectionalLight(0x58e6ff, 1.4);
  rim.position.set(-4, 4, -5);
  scene.add(new HemisphereLight(0xbfd4ff, 0x2a1c40, 1.6), sun, rim, new PointLight(0x9fdcff, 6, 8, 2));
  // Pedestal: dos círculos rúnicos que giran en sentidos contrarios, del color de la magia
  const runeOuter = runeDisc(1.55, 0xffffff, 0.9, "sigil");
  runeOuter.position.y = 0.02;
  const runeInner = runeDisc(0.95, 0xffffff, 0.75, "lotus");
  runeInner.position.y = 0.03;
  scene.add(runeOuter, runeInner);
  // Chispas que suben alrededor del mago
  const SPARKS = 60;
  const pos = new Float32Array(SPARKS * 3);
  const sparkSeed = [];
  for (let k = 0; k < SPARKS; k++) {
    sparkSeed.push({ a: Math.random() * Math.PI * 2, r: 0.5 + Math.random() * 1.1, y: Math.random() * 3, v: 0.3 + Math.random() * 0.6 });
  }
  const sparkGeo = new BufferGeometry();
  sparkGeo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  const sparks = new Points(
    sparkGeo,
    new PointsMaterial({ size: 0.14, map: dotTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending }),
  );
  scene.add(sparks);
  const ch = createCharacter("mage", HERO_HEIGHT.mage);
  scene.add(ch.root);
  const p = { renderer, canvas, scene, camera, ch, runeOuter, runeInner, sparks, sparkSeed, time: 0, angle: 0.3, spin: 0.35, drag: null, last: 0, running: false };
  canvas.addEventListener("pointerdown", (e) => {
    p.drag = { x: e.clientX, angle: p.angle };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (p.drag) {
      p.angle = p.drag.angle + (e.clientX - p.drag.x) * 0.012;
    }
  });
  const endDrag = () => (p.drag = null);
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  return p;
}

function draw(now) {
  const p = preview;
  if (!p.canvas.isConnected) {
    p.running = false;
    return;
  }
  const dt = Math.min(0.05, p.last ? (now - p.last) / 1000 : 0);
  p.last = now;
  const w = p.canvas.clientWidth;
  const h = p.canvas.clientHeight;
  if (w && h && (p.canvas.width !== Math.round(w * p.renderer.getPixelRatio()) || p.camera.aspect !== w / h)) {
    p.renderer.setSize(w, h, false);
    p.camera.aspect = w / h;
    p.camera.updateProjectionMatrix();
  }
  if (!p.drag) {
    p.angle += dt * p.spin;
  }
  p.ch.root.rotation.y = p.angle;
  p.time += dt;
  p.runeOuter.rotation.z = p.time * 0.35;
  p.runeInner.rotation.z = -p.time * 0.7;
  p.runeInner.material.opacity = 0.6 + 0.2 * Math.sin(p.time * 2.4);
  const arr = p.sparks.geometry.attributes.position.array;
  p.sparkSeed.forEach((s, k) => {
    s.y += dt * s.v;
    if (s.y > 3.2) {
      s.y = 0;
    }
    const a = s.a + p.time * 0.3;
    arr[k * 3] = Math.cos(a) * s.r;
    arr[k * 3 + 1] = s.y;
    arr[k * 3 + 2] = Math.sin(a) * s.r;
  });
  p.sparks.geometry.attributes.position.needsUpdate = true;
  p.ch.mixer.update(dt);
  p.renderer.render(p.scene, p.camera);
  requestAnimationFrame(draw);
}

/** Coloca la vista previa dentro de "host" con el aspecto y el arma dados. */
export function mountHeroPreview(host, look, weaponId) {
  if (!host) {
    return;
  }
  preview ??= createPreview();
  const key = heroModelKey(look);
  if (preview.ch.key !== key) {
    preview.scene.remove(preview.ch.root);
    preview.ch.mixer.stopAllAction();
    preview.ch = createCharacter(key, HERO_HEIGHT[key]);
    preview.scene.add(preview.ch.root);
  }
  applyLook(preview.ch, look, weaponId);
  const magic = MAGIC[look.magic] ?? MAGIC.arcane;
  preview.runeOuter.material.color.set(magic.bigSpark);
  preview.runeInner.material.color.set(magic.small);
  preview.sparks.material.color.set(magic.spark);
  host.appendChild(preview.canvas);
  if (!preview.running) {
    preview.running = true;
    preview.last = 0;
    requestAnimationFrame(draw);
  }
}
