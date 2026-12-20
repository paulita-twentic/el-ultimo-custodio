/**
 * Lanzamiento de las 4 habilidades (descarga, meteoro, destello y nova) y de sus alternativas
 * (lanza de hielo, cadena de rayos, escudo arcano y tormenta de almas).
 */
import { CircleGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry } from "three";
import { playAnim } from "../core/models.js";
import { glowMaterial, scene } from "../core/scene.js";
import { IS_TOUCH, dist2D } from "../core/utils.js";
import { burst, floatText, lightning, ringPulse } from "../fx/effects.js";
import { clearRuneFlashes, runeDisc, runeFlash, updateRuneFlashes } from "../fx/runeCircle.js";
import { t } from "../i18n/index.js";
import { isWall, lineOfSight, pushOutOfWalls } from "../world/level.js";
import { damageEnemy, enemies } from "./enemies.js";
import { aimDirection } from "./hero.js";
import { P, abVal, slotDef } from "./progress.js";
import {
  METEOR_GEO,
  PROJ_MAT,
  destroyFoeProjectilesNear,
  magicFx,
  spawnProjectile,
} from "./projectiles.js";
import { skillAim } from "./skillAim.js";
import { G, cooldownMax, cooldowns, hero, moveInput } from "./state.js";

const meteors = [];

const storms = [];

const ICE_MAT = new MeshBasicMaterial({ color: 0xdff6ff });

const ICE_GLOW = glowMaterial(0x7fd0ff, 0.45, true);

let shieldMesh = null;

let shieldRune = null;

export function castAbility(idx) {
  if (G.mode !== "play" || cooldowns[idx] > 0) {
    return;
  }
  const ab = slotDef(idx);
  if (hero.mana < ab.mana) {
    showNoMana();
    return;
  }
  const variant = P.abilVar[idx];
  // La cadena de rayos necesita un objetivo: sin él no gasta maná ni enfriamiento
  let chainFirst = null;
  if (variant && idx === 1) {
    chainFirst = chainTarget();
    if (!chainFirst) {
      floatText(hero.pos, 3.2, t("noTarget"), "#bfe8ff");
      return;
    }
  }
  hero.mana -= ab.mana;
  cooldowns[idx] = cooldownMax[idx] = abVal(idx, "cd") * hero.cdr;
  let { dx: dx, dz: dz, d: dist } = aimDirection();
  if (idx === 2 && IS_TOUCH && !skillAim.casting && (moveInput.x || moveInput.z)) {
    dx = hero.fx;
    dz = hero.fz;
    dist = 99;
  }
  hero.fx = dx;
  hero.fz = dz;
  hero.faceT = 0.35;
  hero.c.root.rotation.y = Math.atan2(dx, dz);
  if (variant) {
    castAlternative(idx, dx, dz, dist, chainFirst);
  } else if (idx === 0) {
    playAnim(hero.c, "attack", true, 2.2);
    spawnProjectile("big", hero.pos, dx, dz, 24, 16 / 24, abVal(0, "dmg") * hero.abil, {
      ability: true,
      pierce: abVal(0, "pierce") > 0,
    });
  } else if (idx === 1) {
    playAnim(hero.c, "cast", true, 2.4);
    const radius = abVal(1, "radius");
    const dist2 = Math.min(dist, 11);
    const target = {
      x: hero.pos.x + dx * dist2,
      z: hero.pos.z + dz * dist2,
    };
    const group = new Group();
    const ring = new Mesh(
      new RingGeometry(radius - 0.15, radius, 48),
      glowMaterial(0xffb04a, 0.95, true),
    );
    const fill = new Mesh(new CircleGeometry(radius, 48), glowMaterial(0xff7a2a, 0.4, true));
    fill.scale.setScalar(0.01);
    group.add(ring, fill);
    group.rotation.x = -Math.PI / 2;
    group.position.set(target.x, 0.06, target.z);
    scene.add(group);
    const rock = new Mesh(METEOR_GEO, PROJ_MAT.foe);
    rock.scale.setScalar(1.8);
    scene.add(rock);
    meteors.push({
      g: group,
      fill: fill,
      rock: rock,
      pos: target,
      t: 0,
      delay: 0.65,
      r: radius,
      dmg: abVal(1, "dmg") * hero.abil,
    });
  } else if (idx === 2) {
    burst(hero.pos, magicFx.spark, 14, 5);
    ringPulse(hero.pos, magicFx.spark, 1.8, 0.3);
    runeFlash(scene, hero.pos, magicFx.spark, 1.8, 0.45);
    let jump = Math.min(dist, abVal(2, "dist"));
    for (; jump > 0 && isWall(hero.pos.x + dx * jump, hero.pos.z + dz * jump); ) {
      jump -= 0.5;
    }
    hero.pos.x += dx * Math.max(0, jump);
    hero.pos.z += dz * Math.max(0, jump);
    pushOutOfWalls(hero.pos, hero.r);
    hero.invuln = abVal(2, "invuln");
    burst(hero.pos, magicFx.spark, 14, 5);
    ringPulse(hero.pos, magicFx.spark, 1.8, 0.3);
    runeFlash(scene, hero.pos, magicFx.spark, 2.2, 0.55);
  } else {
    playAnim(hero.c, "cast", true, 2);
    const radius = abVal(3, "radius");
    ringPulse(hero.pos, magicFx.bigSpark, radius, 0.5);
    ringPulse(hero.pos, 0xffffff, radius * 0.7, 0.35);
    runeFlash(scene, hero.pos, magicFx.bigSpark, radius, 0.7, "lotus");
    burst(hero.pos, magicFx.bigSpark, 40, 14);
    for (const enemy of [...enemies]) {
      const d = dist2D(enemy.pos, hero.pos);
      if (!(d > radius + enemy.r || enemy.born > 0)) {
        if (enemy.type !== "boss") {
          const nx = (enemy.pos.x - hero.pos.x) / (d || 1);
          const nz = (enemy.pos.z - hero.pos.z) / (d || 1);
          for (let k = 0; k < 7; k++) {
            enemy.pos.x += nx * 0.5;
            enemy.pos.z += nz * 0.5;
            pushOutOfWalls(enemy.pos, enemy.r);
          }
        }
        damageEnemy(enemy, abVal(3, "dmg") * hero.abil, true);
      }
    }
    destroyFoeProjectilesNear(hero.pos, radius);
  }
}

// Enemigo más cercano al punto apuntado, a la vista y a menos de 12 del héroe
function chainTarget() {
  const { dx, dz, d } = aimDirection();
  const reach = Math.min(d, 11);
  const aim = { x: hero.pos.x + dx * reach, z: hero.pos.z + dz * reach };
  let best = null;
  let bestD = 5;
  for (const enemy of enemies) {
    if (enemy.born > 0 || dist2D(enemy.pos, hero.pos) > 12 || !lineOfSight(hero.pos, enemy.pos)) {
      continue;
    }
    const d2 = dist2D(enemy.pos, aim) - enemy.r;
    if (d2 < bestD) {
      bestD = d2;
      best = enemy;
    }
  }
  return best;
}

function castAlternative(idx, dx, dz, dist, chainFirst) {
  if (idx === 0) {
    // Lanza de hielo
    playAnim(hero.c, "attack", true, 2.2);
    runeFlash(scene, hero.pos, 0x9fe8ff, 1.6, 0.4);
    spawnProjectile("big", hero.pos, dx, dz, 18, 0.8, abVal(0, "dmg") * hero.abil, {
      ability: true,
      freeze: abVal(0, "freeze"),
      mat: ICE_MAT,
      glowMat: ICE_GLOW,
      spark: 0xbfeaff,
    });
  } else if (idx === 1) {
    // Cadena de rayos
    playAnim(hero.c, "attack", true, 2.4);
    const dmg = abVal(1, "dmg") * hero.abil;
    const hits = [chainFirst];
    lightning(hero.pos, chainFirst.pos, 0xd8f4ff);
    let cur = chainFirst;
    for (let k = 0; k < abVal(1, "jumps"); k++) {
      let next = null;
      let nd = 6;
      for (const enemy of enemies) {
        if (enemy.born > 0 || hits.includes(enemy)) {
          continue;
        }
        const d = dist2D(enemy.pos, cur.pos);
        if (d < nd) {
          nd = d;
          next = enemy;
        }
      }
      if (!next) {
        break;
      }
      lightning(cur.pos, next.pos, 0xd8f4ff);
      hits.push(next);
      cur = next;
    }
    hits.forEach((enemy, k) => {
      burst(enemy.pos, 0xd8f4ff, 6, 3, 1.3);
      runeFlash(scene, enemy.pos, magicFx.spark, 1.3, 0.35);
      // Cada salto hace un 10 % menos de daño
      damageEnemy(enemy, dmg * Math.pow(0.9, k), true);
    });
  } else if (idx === 2) {
    // Escudo arcano
    hero.shield = abVal(2, "shield") * hero.abil;
    hero.shieldT = abVal(2, "dur");
    ringPulse(hero.pos, magicFx.spark, 2, 0.35);
    runeFlash(scene, hero.pos, magicFx.spark, 2.4, 0.5, "lotus");
    burst(hero.pos, magicFx.spark, 16, 4);
  } else {
    // Tormenta de almas
    playAnim(hero.c, "cast", true, 2);
    const radius = abVal(3, "radius");
    const reach = Math.min(dist, 11);
    const pos = { x: hero.pos.x + dx * reach, z: hero.pos.z + dz * reach };
    // Dos círculos rúnicos que giran en sentidos contrarios
    const group = new Group();
    const outer = runeDisc(radius, magicFx.bigSpark, 0.95, "sigil");
    const inner = runeDisc(radius * 0.62, magicFx.small, 0.8, "lotus");
    inner.position.y = 0.02;
    group.add(outer, inner);
    group.position.set(pos.x, 0.07, pos.z);
    scene.add(group);
    runeFlash(scene, pos, magicFx.small, radius * 1.1, 0.5);
    ringPulse(pos, magicFx.bigSpark, radius, 0.4);
    storms.push({
      outer,
      inner,
      g: group,
      pos,
      r: radius,
      t: abVal(3, "dur"),
      tick: 0,
      dmg: abVal(3, "dps") * hero.abil * 0.5,
    });
  }
}

function updateStorms(dt) {
  for (let k = storms.length - 1; k >= 0; k--) {
    const storm = storms[k];
    storm.t -= dt;
    storm.tick -= dt;
    storm.outer.rotation.z += dt * 0.8;
    storm.inner.rotation.z -= dt * 1.6;
    // Aparece y se apaga suavemente
    const fade = Math.min(1, storm.t / 0.4);
    storm.outer.material.opacity = 0.7 * fade;
    storm.inner.material.opacity = 0.5 * fade;
    if (Math.random() < 0.6) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * storm.r;
      burst({ x: storm.pos.x + Math.cos(a) * r, z: storm.pos.z + Math.sin(a) * r }, Math.random() < 0.5 ? magicFx.bigSpark : magicFx.small, 1, 2, 0.4);
    }
    if (storm.tick <= 0 && storm.t > 0) {
      storm.tick = 0.5;
      for (const enemy of [...enemies]) {
        if (enemy.born <= 0 && dist2D(enemy.pos, storm.pos) < storm.r + enemy.r) {
          damageEnemy(enemy, storm.dmg, true);
        }
      }
    }
    if (storm.t <= 0) {
      disposeMeteor(storm);
      storms.splice(k, 1);
    }
  }
}

function updateShield() {
  const on = G.mode === "play" && hero.shieldT > 0 && hero.shield > 0;
  if (on && !shieldMesh) {
    shieldMesh = new Mesh(new SphereGeometry(1.25, 20, 14), glowMaterial(magicFx.smallGlow, 0.22, true));
    scene.add(shieldMesh);
  }
  if (on && !shieldRune) {
    shieldRune = runeDisc(1.6, magicFx.spark, 0.85, "lotus");
    scene.add(shieldRune);
  }
  if (shieldRune) {
    shieldRune.visible = on;
    if (on) {
      shieldRune.position.set(hero.pos.x, 0.07, hero.pos.z);
      shieldRune.rotation.z = G.time * 1.2;
      shieldRune.material.color.set(magicFx.spark);
    }
  }
  if (shieldMesh) {
    shieldMesh.visible = on;
    if (on) {
      shieldMesh.position.set(hero.pos.x, 1.3, hero.pos.z);
      shieldMesh.material.color.set(magicFx.smallGlow);
      shieldMesh.material.opacity = 0.14 + 0.08 * Math.sin(G.time * 8);
    }
  }
}

export function updateMeteors(dt) {
  updateRuneFlashes(dt);
  updateStorms(dt);
  updateShield();
  for (let k2 = meteors.length - 1; k2 >= 0; k2--) {
    const meteor = meteors[k2];
    meteor.t += dt;
    const k = Math.min(1, meteor.t / meteor.delay);
    meteor.fill.scale.setScalar(k || 0.01);
    meteor.rock.position.set(
      meteor.pos.x + (1 - k) * 5,
      (1 - k) * 16 + 0.5,
      meteor.pos.z - (1 - k) * 3,
    );
    if (k >= 1) {
      burst(meteor.pos, 0xff9a3a, 30, 9, 0.5);
      ringPulse(meteor.pos, 0xffd08a, meteor.r * 1.15, 0.35);
      for (const enemy of [...enemies]) {
        if (enemy.born <= 0 && dist2D(enemy.pos, meteor.pos) < meteor.r + enemy.r) {
          damageEnemy(enemy, meteor.dmg, true);
        }
      }
      disposeMeteor(meteor);
      meteors.splice(k2, 1);
    }
  }
}

function disposeMeteor(m) {
  scene.remove(m.g);
  if (m.rock) {
    scene.remove(m.rock);
  }
  m.g.traverse((obj) => {
    const mesh = obj;
    if (mesh.isMesh) {
      // Los círculos rúnicos comparten geometría: solo se libera su material
      if (!mesh.userData.sharedGeo) {
        mesh.geometry.dispose();
      }
      mesh.material.dispose();
    }
  });
}

export function clearMeteors() {
  for (const meteor of meteors) {
    disposeMeteor(meteor);
  }
  meteors.length = 0;
  for (const storm of storms) {
    disposeMeteor(storm);
  }
  storms.length = 0;
  clearRuneFlashes();
  hero.shieldT = 0;
  updateShield();
}

const showNoMana = () => floatText(hero.pos, 3.2, t("noMana"), "#7fc4ff");
