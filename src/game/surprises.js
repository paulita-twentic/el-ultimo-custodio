/**
 * Sorpresas de los mundos 2 y 3 (se activan con "surprises: true" en el nivel, src/data/worlds.js):
 *  - Enemigo de élite: a veces un enemigo sale dorado, más grande y resistente, y suelta mucho oro.
 *  - Cofre escondido: aparece en un rincón del mapa; al acercarte suelta oro y te cura.
 *  - Emboscada: al limpiar el nivel, a veces llega una última oleada por sorpresa.
 *  - Duende del tesoro (mundos 4+): un esbirro dorado que huye; si lo atrapas suelta un montón de oro.
 *  - Santuario rúnico (mundos 4+): un círculo en el suelo que recarga las habilidades y el maná.
 */
import { BoxGeometry, CylinderGeometry, Group, Mesh, OctahedronGeometry, RingGeometry } from "three";
import { glowMaterial, scene, solidMaterial } from "../core/scene.js";
import { dist2D, rand } from "../core/utils.js";
import { burst, floatText, ringPulse, showBanner } from "../fx/effects.js";
import { t } from "../i18n/index.js";
import { level } from "../world/level.js";
import { randomFreeSpot } from "../world/navigation.js";
import { spawnEnemy } from "./enemies.js";
import { dropCoin } from "./rewards.js";
import { G, cooldowns, hero } from "./state.js";
import { addStat } from "./progress.js";

const ELITE_CHANCE = 0.1;
const CHEST_CHANCE = 0.6;
const AMBUSH_CHANCE = 0.45;
const GOBLIN_CHANCE = 0.5;
const SHRINE_CHANCE = 0.5;

let chest = null;
let shrine = null;

export function setupSurprises(def, extra = false) {
  clearSurprises();
  G.surprises = !!def.surprises;
  G.ambushDone = !G.surprises || !!def.boss || Math.random() > AMBUSH_CHANCE;
  // Duende y santuario solo en los mundos que los activan (extraSurprises en worlds.js)
  G.goblinT = G.surprises && extra && !def.boss && Math.random() < GOBLIN_CHANCE ? rand(10, 30) : -1;
  if (G.surprises && extra && Math.random() < SHRINE_CHANCE) {
    makeShrine();
  }
  if (!G.surprises || Math.random() > CHEST_CHANCE) {
    return;
  }
  // Lejos de la salida, para que haya que buscarlo
  const spot = randomFreeSpot(level().spawn, 14);
  const group = new Group();
  const wood = solidMaterial(0x7a4a2a);
  const gold = solidMaterial(0xf2c24a, 0.5);
  const box = new Mesh(new BoxGeometry(1.1, 0.7, 0.75), wood);
  box.position.y = 0.35;
  const lid = new Mesh(new BoxGeometry(1.16, 0.28, 0.8), wood);
  lid.position.y = 0.84;
  const band = new Mesh(new BoxGeometry(0.16, 1.02, 0.82), gold);
  band.position.y = 0.5;
  const lock = new Mesh(new BoxGeometry(0.22, 0.24, 0.1), gold);
  lock.position.set(0, 0.62, 0.42);
  box.castShadow = lid.castShadow = true;
  group.add(box, lid, band, lock);
  group.position.set(spot.x, 0, spot.z);
  group.rotation.y = rand(0, Math.PI * 2);
  scene.add(group);
  chest = { group, lid, t: 0 };
}

function clearChest() {
  if (chest) {
    scene.remove(chest.group);
    chest.group.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    chest = null;
  }
}

function makeShrine() {
  const spot = randomFreeSpot(level().spawn, 10);
  const group = new Group();
  const ring = new Mesh(new RingGeometry(1.1, 1.4, 32), glowMaterial(0x8affff, 0.85, true));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  const base = new Mesh(new CylinderGeometry(1, 1.1, 0.2, 16), solidMaterial(0x9aa4b8));
  base.position.y = 0.1;
  const gem = new Mesh(new OctahedronGeometry(0.35), solidMaterial(0x8affff, 1.6));
  gem.position.y = 1.4;
  group.add(base, ring, gem);
  group.position.set(spot.x, 0, spot.z);
  scene.add(group);
  shrine = { group, gem, ring };
}

function clearShrine() {
  if (shrine) {
    scene.remove(shrine.group);
    shrine.group.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    shrine = null;
  }
}

function spawnGoblin() {
  const goblin = spawnEnemy("grunt", G.power);
  goblin.flee = true;
  goblin.fleeT = 14;
  goblin.speed *= 1.35;
  goblin.dmg = 0;
  goblin.hp = goblin.maxHp = goblin.maxHp * 1.5;
  goblin.gold *= 15;
  goblin.xp *= 2;
  goblin.c.base *= 0.8;
  goblin.c.root.scale.setScalar(goblin.c.base);
  goblin.c.root.traverse((obj) => {
    if (obj.isMesh && !obj.name.includes("Eyes")) {
      const mat = obj.material.clone();
      mat.color.set(0xfff0a0);
      mat.emissive.set(0x6a5000);
      mat.emissiveIntensity = 0.7;
      obj.material = mat;
    }
  });
  goblin.fg.material.color.set(0xffd24a);
  showBanner("💰 " + t("goblinTitle"), t("goblinSub"), 1800);
}

export function updateSurprises(dt) {
  if (G.goblinT > 0 && !G.cleared) {
    G.goblinT -= dt;
    if (G.goblinT <= 0) {
      spawnGoblin();
    }
  }
  if (shrine) {
    shrine.gem.rotation.y += dt * 2;
    shrine.gem.position.y = 1.4 + Math.sin(performance.now() / 400) * 0.15;
    shrine.ring.rotation.z += dt;
    if (dist2D(shrine.group.position, hero.pos) < 1.3) {
      cooldowns.fill(0);
      hero.mana = hero.maxMana;
      hero.invuln = Math.max(hero.invuln, 2);
      ringPulse(shrine.group.position, 0x8affff, 5, 0.8);
      burst(hero.pos, 0x8affff, 30, 8);
      showBanner("✦ " + t("shrineTitle"), t("shrineSub"), 1600);
      clearShrine();
    }
  }
  if (!chest) {
    return;
  }
  chest.t += dt;
  // Late un poco para llamar la atención
  chest.group.scale.setScalar(1 + Math.max(0, Math.sin(chest.t * 4)) * 0.06);
  if (dist2D(chest.group.position, hero.pos) < 1.6) {
    const pos = chest.group.position;
    const value = Math.round(4 * G.power);
    for (let k = 0; k < 8; k++) {
      dropCoin(pos, value);
    }
    hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.3);
    hero.mana = Math.min(hero.maxMana, hero.mana + hero.maxMana * 0.3);
    burst(pos, 0xffd24a, 30, 7);
    ringPulse(pos, 0xffd24a, 3, 0.6);
    floatText(hero.pos, 3.8, "+30% ❤", "#7fff9a", true);
    showBanner("🎁 " + t("chestTitle"), t("chestSub"), 1600);
    addStat("chests");
    clearChest();
  }
}

/** Convierte a un enemigo recién aparecido en élite (si toca). */
export function maybeElite(enemy) {
  if (!G.surprises || enemy.type === "boss" || Math.random() > ELITE_CHANCE) {
    return;
  }
  enemy.elite = true;
  enemy.hp = enemy.maxHp = enemy.maxHp * 3;
  enemy.dmg *= 1.3;
  enemy.xp *= 3;
  enemy.gold *= 6;
  enemy.c.base *= 1.25;
  enemy.c.root.scale.setScalar(enemy.c.base);
  enemy.c.root.traverse((obj) => {
    if (obj.isMesh && !obj.name.includes("Eyes")) {
      const mat = obj.material.clone();
      mat.color.set(0xffe08a);
      mat.emissive.set(0x7a4a00);
      mat.emissiveIntensity = 0.6;
      obj.material = mat;
    }
  });
  enemy.fg.material.color.set(0xffd24a);
  ringPulse(enemy.pos, 0xffd24a, 3, 0.7);
}

/** Al limpiar el nivel: devuelve true si empieza una emboscada (y entonces aún no se abre el portal). */
export function tryAmbush() {
  if (G.ambushDone) {
    return false;
  }
  G.ambushDone = true;
  const n = 4 + ((Math.random() * 3) | 0);
  for (let k = 0; k < n; k++) {
    G.queue.push(k === 0 ? "brute" : Math.random() < 0.4 ? "shooter" : "grunt");
  }
  G.spawnT = 1.4;
  showBanner("⚔ " + t("ambushTitle"), t("ambushSub"), 2200);
  return true;
}

export function clearSurprises() {
  clearChest();
  clearShrine();
  G.goblinT = -1;
}
