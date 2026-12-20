/**
 * Efectos visuales: partículas, anillos, rayos, números de daño, banners y destellos de pantalla.
 */
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from "three";
import { camera, glowMaterial, scene } from "../core/scene.js";
import { $, TEST_MODE, rand } from "../core/utils.js";

const particles = [];

const rings = [];

export const corpses = [];

const particleGeo = new SphereGeometry(0.12, 5, 4);

const particleMats = {};

export function burst(pos, color, count = 10, speed = 6, y = 1) {
  const mat =
    particleMats[color] ??
    (particleMats[color] = new MeshBasicMaterial({
      color: color,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }));
  for (let n = 0; n < count; n++) {
    const mesh = new Mesh(particleGeo, mat);
    mesh.position.set(pos.x, y, pos.z);
    const ang = rand(0, Math.PI * 2);
    const vel = rand(0.3, 1) * speed;
    scene.add(mesh);
    particles.push({
      m: mesh,
      vx: Math.cos(ang) * vel,
      vy: rand(2, 7),
      vz: Math.sin(ang) * vel,
      life: rand(0.3, 0.7),
      max: 0.7,
    });
  }
}

export function ringPulse(pos, color, radius, dur = 0.45) {
  const mesh = new Mesh(new RingGeometry(0.8, 1, 48), glowMaterial(color, 0.9, true));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(pos.x, 0.08, pos.z);
  scene.add(mesh);
  rings.push({
    m: mesh,
    t: 0,
    dur: dur,
    radius: radius,
  });
}

export function lightning(from, to, color = 0xbfe8ff) {
  const geo = new BufferGeometry();
  const pts = [];
  const SEGS = 6;
  for (let s = 0; s <= SEGS; s++) {
    const f = s / SEGS;
    const jitter = s === 0 || s === SEGS ? 0 : 0.35;
    pts.push(
      from.x + (to.x - from.x) * f + rand(-jitter, jitter),
      1.3 + rand(-jitter, jitter),
      from.z + (to.z - from.z) * f + rand(-jitter, jitter),
    );
  }
  geo.setAttribute("position", new Float32BufferAttribute(pts, 3));
  const line = new Line(
    geo,
    new LineBasicMaterial({
      color: color,
      transparent: true,
      blending: AdditiveBlending,
    }),
  );
  scene.add(line);
  bolts.push({
    line: line,
    t: 0,
  });
}

const bolts = [];

const tmpVec = new Vector3();

export function floatText(pos, y, text, color, big = false) {
  if (TEST_MODE) {
    return;
  }
  tmpVec.set(pos.x, y, pos.z).project(camera);
  const el = document.createElement("div");
  el.className = big ? "dmg big" : "dmg";
  el.textContent = String(text);
  el.style.color = color;
  el.style.left = (tmpVec.x * 0.5 + 0.5) * innerWidth + rand(-12, 12) + "px";
  el.style.top = (-tmpVec.y * 0.5 + 0.5) * innerHeight + "px";
  document.body.appendChild(el);
  setTimeout(() => el.remove(), big ? 1300 : 800);
}

let bannerTimer;

export function showBanner(title, sub = "", ms = 1900) {
  $("bt").textContent = title;
  $("bs").textContent = sub;
  $("banner").classList.add("on");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => $("banner").classList.remove("on"), ms);
}

export function hideBanner() {
  clearTimeout(bannerTimer);
  $("banner").classList.remove("on");
}

export function hurtFlash() {
  const el = $("flash");
  el.style.transition = "none";
  el.style.opacity = ".8";
  requestAnimationFrame(() => {
    el.style.transition = "";
    el.style.opacity = "0";
  });
}

export function fadeIn() {
  if (TEST_MODE) {
    return;
  }
  const el = $("fade");
  el.style.transition = "none";
  el.style.opacity = "1";
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      el.style.transition = "";
      el.style.opacity = "0";
    }),
  );
}

export function updateEffects(dt) {
  for (let k = rings.length - 1; k >= 0; k--) {
    const ring = rings[k];
    ring.t += dt;
    const f = ring.t / ring.dur;
    ring.m.scale.setScalar(Math.max(0.01, f * ring.radius));
    ring.m.material.opacity = 0.9 * (1 - f);
    if (f >= 1) {
      scene.remove(ring.m);
      ring.m.geometry.dispose();
      ring.m.material.dispose();
      rings.splice(k, 1);
    }
  }
  for (let k = particles.length - 1; k >= 0; k--) {
    const p = particles[k];
    p.life -= dt;
    p.vy -= 16 * dt;
    p.m.position.x += p.vx * dt;
    p.m.position.y = Math.max(0.05, p.m.position.y + p.vy * dt);
    p.m.position.z += p.vz * dt;
    p.m.scale.setScalar(Math.max(0.01, p.life / p.max));
    if (p.life <= 0) {
      scene.remove(p.m);
      particles.splice(k, 1);
    }
  }
  for (let k = bolts.length - 1; k >= 0; k--) {
    const bolt = bolts[k];
    bolt.t += dt;
    bolt.line.material.opacity = 1 - bolt.t / 0.25;
    if (bolt.t > 0.25) {
      scene.remove(bolt.line);
      bolt.line.geometry.dispose();
      bolt.line.material.dispose();
      bolts.splice(k, 1);
    }
  }
  for (let k = corpses.length - 1; k >= 0; k--) {
    const corpse = corpses[k];
    corpse.t += dt;
    corpse.c.mixer.update(dt);
    if (corpse.t > 1.5) {
      corpse.c.root.position.y -= dt * 1.5;
    }
    if (corpse.t > 2.3) {
      scene.remove(corpse.c.root);
      corpses.splice(k, 1);
    }
  }
}

export function clearEffects() {
  for (const corpse of corpses) {
    scene.remove(corpse.c.root);
  }
  corpses.length = 0;
  for (const p of particles) {
    scene.remove(p.m);
  }
  particles.length = 0;
  for (const bolt of bolts) {
    scene.remove(bolt.line);
  }
  bolts.length = 0;
}
