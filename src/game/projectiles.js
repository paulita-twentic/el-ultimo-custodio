/**
 * Proyectiles del héroe y de los enemigos: movimiento, impactos y limpieza.
 */
import { IcosahedronGeometry, Mesh, MeshBasicMaterial, SphereGeometry } from "three";
import { glowMaterial, scene } from "../core/scene.js";
import { dist2D } from "../core/utils.js";
import { MAGIC } from "../data/look.js";
import { burst } from "../fx/effects.js";
import { isWall } from "../world/level.js";
import { damageEnemy, enemies } from "./enemies.js";
import { damageHero } from "./hero.js";
import { hero } from "./state.js";

const projectiles = [];

const PROJ_GEO = {
  small: new SphereGeometry(0.24, 8, 6),
  big: new IcosahedronGeometry(0.48, 0),
  foe: new SphereGeometry(0.32, 8, 6),
};

export const PROJ_MAT = {
  small: new MeshBasicMaterial({
    color: 0x9ff8ff,
  }),
  big: new MeshBasicMaterial({
    color: 0xd9a8ff,
  }),
  foe: new MeshBasicMaterial({
    color: 0xff7a2a,
  }),
};

const PROJ_GLOW = {
  small: glowMaterial(0x58e6ff, 0.35, true),
  big: glowMaterial(0xb060ff, 0.4, true),
  foe: glowMaterial(0xff4a1a, 0.4, true),
};

export const METEOR_GEO = PROJ_GEO.big;

// Color actual de la magia del héroe (lo cambia el aspecto elegido en el campamento)
export const magicFx = { ...MAGIC.arcane };

export function setMagic(id) {
  Object.assign(magicFx, MAGIC[id] ?? MAGIC.arcane);
  PROJ_MAT.small.color.set(magicFx.small);
  PROJ_MAT.big.color.set(magicFx.big);
  PROJ_GLOW.small.color.set(magicFx.smallGlow);
  PROJ_GLOW.big.color.set(magicFx.bigGlow);
}

export function spawnProjectile(kind, from, dx, dz, speed, life, dmg, extra = {}) {
  const mesh = new Mesh(PROJ_GEO[kind], extra.mat ?? PROJ_MAT[kind]);
  const glow = new Mesh(PROJ_GEO[kind], extra.glowMat ?? PROJ_GLOW[kind]);
  glow.scale.setScalar(1.9);
  mesh.add(glow);
  mesh.position.set(from.x + dx * 0.6, 1.3, from.z + dz * 0.6);
  scene.add(mesh);
  projectiles.push({
    m: mesh,
    kind: kind,
    vx: dx * speed,
    vz: dz * speed,
    speed: speed,
    life: life,
    dmg: dmg,
    r: kind === "big" ? 0.75 : 0.32,
    friendly: kind !== "foe",
    hit: new Set(),
    ...extra,
  });
}

export function clearProjectiles(onlyFoes = false) {
  for (let k = projectiles.length - 1; k >= 0; k--) {
    if (!onlyFoes || !projectiles[k].friendly) {
      scene.remove(projectiles[k].m);
      projectiles.splice(k, 1);
    }
  }
}

export function destroyFoeProjectilesNear(pos, radius) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    if (!projectiles[i].friendly && dist2D(projectiles[i].m.position, pos) < radius) {
      scene.remove(projectiles[i].m);
      projectiles.splice(i, 1);
    }
  }
}

export function updateProjectiles(dt) {
  for (let k = projectiles.length - 1; k >= 0; k--) {
    const p = projectiles[k];
    if (!p) {
      continue;
    }
    const pos = p.m.position;
    if (p.homing?.alive) {
      const d = dist2D(pos, p.homing.pos) || 1;
      p.vx = ((p.homing.pos.x - pos.x) / d) * p.speed;
      p.vz = ((p.homing.pos.z - pos.z) / d) * p.speed;
    }
    pos.x += p.vx * dt;
    pos.z += p.vz * dt;
    p.life -= dt;
    let dead = p.life <= 0 || isWall(pos.x, pos.z);
    if (p.kind === "big") {
      p.m.rotation.x += dt * 9;
      p.m.rotation.y += dt * 7;
      if (Math.random() < 0.5) {
        burst(pos, p.spark ?? magicFx.bigSpark, 1, 1.5, 1.3);
      }
    }
    if (!dead && p.friendly) {
      for (const enemy of [...enemies]) {
        if (enemy.born > 0 || p.hit.has(enemy) || dist2D(pos, enemy.pos) > p.r + enemy.r) {
          continue;
        }
        p.hit.add(enemy);
        burst(
          pos,
          p.spark ?? (p.kind === "big" ? magicFx.bigSpark : magicFx.spark),
          p.kind === "big" ? 10 : 4,
          4,
          1.3,
        );
        damageEnemy(enemy, p.dmg, p.ability);
        applyHitEffects(enemy, p);
        // Tras el primer impacto deja de perseguir a su objetivo (si atraviesa, sigue recto)
        p.homing = null;
        if (p.pierceLeft > 0) {
          p.pierceLeft--;
        } else if (!p.pierce) {
          dead = true;
          break;
        }
      }
    } else {
      if (!dead && dist2D(pos, hero.pos) < p.r + hero.r) {
        damageHero(p.dmg);
        burst(pos, 0xff6a2a, 6, 4, 1.3);
        dead = true;
      }
    }
    if (dead) {
      if (p.life > 0) {
        burst(pos, p.friendly ? (p.spark ?? magicFx.spark) : 0xff6a2a, 3, 3, 1.3);
      }
      const idx = projectiles.indexOf(p);
      if (idx >= 0) {
        scene.remove(p.m);
        projectiles.splice(idx, 1);
      }
    }
  }
}

// Efectos del arma o de la habilidad al impactar: quemadura, ralentización y congelación
function applyHitEffects(enemy, p) {
  if (!enemy.alive) {
    return;
  }
  if (p.burn) {
    enemy.burnDps = (p.dmg * p.burn) / p.burnTime;
    enemy.burnT = p.burnTime;
    burst(enemy.pos, 0xff7a1a, 4, 2, 1.3);
  }
  if (p.slow) {
    enemy.slowMul = Math.min(enemy.slowT > 0 ? enemy.slowMul : 1, 1 - p.slow);
    enemy.slowT = Math.max(enemy.slowT ?? 0, p.slowTime);
  }
  if (p.freeze) {
    // El jefe no se congela del todo: solo se ralentiza a la mitad
    enemy.slowMul = enemy.type === "boss" ? 0.5 : 0;
    enemy.slowT = Math.max(enemy.slowT ?? 0, p.freeze);
    burst(enemy.pos, 0xbfeaff, 10, 3, 1.3);
  }
}
