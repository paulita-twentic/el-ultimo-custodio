/**
 * Enemigos: aparición, IA (perseguir, disparar, jefe), daño y muerte.
 */
import { Group, Mesh, PlaneGeometry } from "three";
import { createCharacter, playAnim, turnTowards } from "../core/models.js";
import { camera, glowMaterial, scene } from "../core/scene.js";
import { dist2D, rand } from "../core/utils.js";
import { ENEMY_TYPES } from "../data/enemies.js";
import { burst, corpses, floatText, ringPulse } from "../fx/effects.js";
import { level, lineOfSight, pushOutOfWalls, wideLineOfSight } from "../world/level.js";
import { flowDirection, navLayerForRadius, randomFreeSpot } from "../world/navigation.js";
import { damageHero } from "./hero.js";
import { spawnProjectile } from "./projectiles.js";
import { onEnemyKilled } from "./rewards.js";
import { G, hero } from "./state.js";
import { logPracticeDamage } from "./modes.js";

export function damageEnemy(enemy, amount, isAbility = false) {
  if (!enemy.alive) {
    return;
  }
  amount = Math.max(1, Math.round(amount));
  enemy.hp -= amount;
  enemy.lastHit = G.time;
  if (G.run === "practice") {
    logPracticeDamage(amount);
  }
  // Los muñecos de práctica no se rompen: vuelven a tener toda la vida
  if (enemy.def.dummy && enemy.hp <= 0) {
    enemy.hp = enemy.maxHp;
  }
  enemy.punch = 0.12;
  floatText(enemy.pos, enemy.h + 0.3, amount, isAbility ? "#ffd76a" : "#ffffff");
  // Robo de vida
  if (hero.ls) {
    hero.hp = Math.min(hero.maxHp, hero.hp + amount * hero.ls);
  }
  if (enemy.hp <= 0) {
    const isBoss = enemy.type === "boss";
    burst(enemy.pos, isBoss ? 0xf0c24a : 0xff8a6a, isBoss ? 60 : 12, isBoss ? 12 : 6);
    removeEnemy(enemy, false);
    onEnemyKilled(enemy);
  }
}

export const enemies = [];

export function spawnEnemy(type, power, near) {
  // El jefe de cada mundo usa su propio tipo (G.bossType); el resto puede llevar el tinte del mundo
  const def = type === "boss" ? (ENEMY_TYPES[G.bossType] ?? ENEMY_TYPES.boss) : ENEMY_TYPES[type];
  const ch = createCharacter(def.model, def.h, def.tint ?? G.foeTint);
  const spot = near
    ? randomFreeSpot(hero.pos, 2, near, 3.5)
    : randomFreeSpot(hero.pos, type === "boss" ? 11 : 9);
  ch.root.position.set(spot.x, 0, spot.z);
  scene.add(ch.root);
  const barW = Math.max(1.3, def.r * 2.2);
  const bar = new Group();
  bar.add(new Mesh(new PlaneGeometry(barW + 0.1, 0.26), glowMaterial(0x05070c, 0.85)));
  const barFill = new Mesh(
    new PlaneGeometry(barW, 0.16),
    glowMaterial(type === "boss" ? 0xf0c24a : 0xe5483f),
  );
  barFill.position.z = 0.01;
  bar.add(barFill);
  bar.visible = false;
  scene.add(bar);
  const enemy = {
    type: type,
    c: ch,
    pos: ch.root.position,
    bar: bar,
    fg: barFill,
    w: barW,
    r: def.r,
    h: def.h,
    speed: def.speed,
    hp: def.hp * power,
    maxHp: def.hp * power,
    dmg: def.dmg * power,
    // xpMul: los mundos lejanos dan más experiencia para que el héroe pueda seguir el ritmo
    xp: Math.round(def.xp * power * (G.xpMul ?? 1)),
    gold: Math.max(1, Math.round(def.gold * power)),
    atkT: rand(0.3, 1),
    wind: 0,
    born: 0.95,
    punch: 0,
    alive: true,
    def: def,
    t1: 3.5,
    t2: 7,
    chk: 0.5,
    lx: spot.x,
    lz: spot.z,
    tried: false,
    detour: 0,
  };
  playAnim(ch, "spawn", true, 2.2);
  ch.root.rotation.y = Math.atan2(hero.pos.x - spot.x, hero.pos.z - spot.z);
  enemies.push(enemy);
  ringPulse(enemy.pos, level().theme.glow, def.r * 2.4, 0.6);
  burst(enemy.pos, level().theme.glow, 8, 3, 0.3);
  return enemy;
}

function removeEnemy(enemy, instant) {
  enemy.alive = false;
  scene.remove(enemy.bar);
  enemies.splice(enemies.indexOf(enemy), 1);
  enemy.bar.traverse((obj) => {
    const mesh = obj;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  });
  if (instant) {
    scene.remove(enemy.c.root);
    return;
  }
  enemy.c.root.scale.setScalar(enemy.c.base);
  playAnim(enemy.c, "die", true);
  enemy.c.lock = 1e9;
  corpses.push({
    c: enemy.c,
    t: 0,
  });
}

export function clearEnemies() {
  for (const enemy of [...enemies]) {
    removeEnemy(enemy, true);
  }
}

export function nearestEnemy(pos, maxDist, exclude) {
  let best = null;
  let bestD = maxDist;
  for (const enemy of enemies) {
    if (enemy === exclude) {
      continue;
    }
    const d = dist2D(pos, enemy.pos) - enemy.r;
    if (d < bestD && enemy.born <= 0 && lineOfSight(pos, enemy.pos)) {
      bestD = d;
      best = enemy;
    }
  }
  return best;
}

function enemyStrike(enemy) {
  if (enemy.type === "shooter") {
    const d = dist2D(enemy.pos, hero.pos) || 1;
    spawnProjectile(
      "foe",
      enemy.pos,
      (hero.pos.x - enemy.pos.x) / d,
      (hero.pos.z - enemy.pos.z) / d,
      10,
      2.4,
      enemy.dmg,
    );
  } else {
    if (dist2D(enemy.pos, hero.pos) < enemy.r + hero.r + (enemy.type === "boss" ? 1.9 : 1.1)) {
      damageHero(enemy.dmg);
      burst(hero.pos, 0xff4a4a, 6, 3);
    }
  }
}

const steer = {
  x: 0,
  z: 0,
};

export function updateEnemies(frameDt) {
  for (const enemy of [...enemies]) {
    let dt = frameDt;
    if (!enemy.alive) {
      continue;
    }
    if (enemy.born > 0) {
      enemy.born -= dt;
      if (enemy.born <= 0) {
        enemy.bar.visible = true;
      }
      continue;
    }
    enemy.punch = Math.max(0, enemy.punch - dt);
    enemy.c.root.scale.setScalar(enemy.c.base * (1 + enemy.punch * 1.4));
    // Quemadura (arma de brasas) y ralentización o congelación (escarcha, lanza de hielo)
    if (enemy.burnT > 0) {
      enemy.burnT -= dt;
      enemy.burnAcc = (enemy.burnAcc ?? 0) + enemy.burnDps * dt;
      if (enemy.burnAcc >= 1 && (enemy.burnT <= 0 || enemy.burnAcc >= enemy.burnDps * 0.5)) {
        const amount = enemy.burnAcc;
        enemy.burnAcc = 0;
        burst(enemy.pos, 0xff7a1a, 2, 1.5, 1.2);
        damageEnemy(enemy, amount, false);
        if (!enemy.alive) {
          continue;
        }
      }
    }
    let slowMul = 1;
    if (enemy.slowT > 0) {
      enemy.slowT -= dt;
      slowMul = enemy.slowMul;
    }
    dt *= slowMul;
    if (enemy.def.dummy) {
      // Muñeco de práctica: no se mueve ni ataca; se recupera si dejas de golpearlo
      if (enemy.hp < enemy.maxHp && G.time - (enemy.lastHit ?? 0) > 3) {
        enemy.hp = enemy.maxHp;
        ringPulse(enemy.pos, 0x9fd8ff, enemy.r * 2, 0.4);
      }
      if (enemy.c.lock <= 0) {
        playAnim(enemy.c, "idle");
      }
      continue;
    }
    enemy.atkT -= dt;
    const dist = dist2D(enemy.pos, hero.pos);
    const canSee = dist < 34 && lineOfSight(enemy.pos, hero.pos);
    const isBoss = enemy.type === "boss";
    enemy.chk -= dt;
    enemy.detour -= dt;
    if (enemy.chk <= 0) {
      if (
        enemy.tried &&
        Math.hypot(enemy.pos.x - enemy.lx, enemy.pos.z - enemy.lz) < enemy.speed * 0.5 * 0.3
      ) {
        enemy.detour = 1.5;
      }
      enemy.chk = 0.5;
      enemy.lx = enemy.pos.x;
      enemy.lz = enemy.pos.z;
      enemy.tried = false;
    }
    const direct =
      canSee && enemy.detour <= 0 && wideLineOfSight(enemy.pos, hero.pos, enemy.r * 0.9);
    let moved = false;
    let faceX = hero.pos.x - enemy.pos.x;
    let faceZ = hero.pos.z - enemy.pos.z;
    const move = (dir) => {
      if (direct) {
        steer.x = faceX / (dist || 1);
        steer.z = faceZ / (dist || 1);
      } else {
        flowDirection(enemy.pos, hero.pos, steer, navLayerForRadius(enemy.r));
      }
      enemy.pos.x += steer.x * enemy.speed * dt * dir;
      enemy.pos.z += steer.z * enemy.speed * dt * dir;
      moved = true;
      enemy.tried = true;
      if (dir > 0) {
        faceX = steer.x;
        faceZ = steer.z;
      }
    };
    if (enemy.wind > 0) {
      enemy.wind -= dt;
      if (enemy.wind <= 0) {
        enemyStrike(enemy);
      }
    } else if (enemy.flee) {
      // Duende del tesoro: huye del héroe y se escapa si no lo atrapas a tiempo
      enemy.fleeT -= frameDt;
      if (enemy.fleeT <= 0) {
        burst(enemy.pos, 0xffd24a, 16, 5);
        floatText(enemy.pos, enemy.h + 0.3, "💨", "#ffd24a");
        removeEnemy(enemy, true);
        continue;
      }
      if (dist < 11) {
        move(-1);
        faceX = -faceX;
        faceZ = -faceZ;
      }
    } else if (enemy.type === "shooter") {
      if (!canSee || dist > 10.5) {
        move(1);
      } else if (dist < 5.5) {
        move(-1);
      }
      if (canSee && dist < 13 && enemy.atkT <= 0) {
        enemy.atkT = 2.4;
        enemy.wind = 0.35;
        playAnim(enemy.c, "attack", true, 2);
      }
    } else if (dist > enemy.r + hero.r + (isBoss ? 0.8 : 0.3)) {
      move(1);
    } else if (enemy.atkT <= 0) {
      enemy.atkT = isBoss ? 1.7 : 1.1;
      enemy.wind = isBoss ? 0.5 : 0.3;
      playAnim(enemy.c, isBoss ? "chop" : "attack", true, isBoss ? 1.5 : 2);
    }
    if (isBoss) {
      enemy.t1 -= dt;
      enemy.t2 -= dt;
      if (enemy.t1 <= 0) {
        enemy.t1 = enemy.hp < enemy.maxHp / 2 ? 2.8 : 4.2;
        playAnim(enemy.c, "cast", true, 2);
        const offset = rand(0, 1);
        const shots = enemy.def.shots ?? 14;
        for (let k = 0; k < shots; k++) {
          const ang = ((k + offset) / shots) * Math.PI * 2;
          spawnProjectile("foe", enemy.pos, Math.cos(ang), Math.sin(ang), 7, 5, enemy.dmg * 0.6);
        }
        ringPulse(enemy.pos, enemy.def.ring ?? 0xff6a2a, 4, 0.4);
      }
      if (enemy.t2 <= 0) {
        enemy.t2 = 9;
        for (const kind of enemy.def.summons ?? ["grunt", "grunt"]) {
          spawnEnemy(kind, G.power, enemy.pos);
        }
      }
    }
    turnTowards(enemy.c.root, Math.atan2(faceX, faceZ), dt, 10);
    if (enemy.c.lock <= 0) {
      playAnim(enemy.c, moved ? "run" : "idle");
    }
  }
  for (let a = 0; a < enemies.length; a++) {
    const ea = enemies[a];
    for (let b = a + 1; b < enemies.length; b++) {
      const eb = enemies[b];
      const dx = eb.pos.x - ea.pos.x;
      const dz = eb.pos.z - ea.pos.z;
      const d = Math.hypot(dx, dz) || 0.01;
      const minD = ea.r + eb.r;
      if (d >= minD) {
        continue;
      }
      const push = (minD - d) / 2;
      const wa = ea.type === "boss" || ea.def.dummy ? 0 : 1;
      const wb = eb.type === "boss" || eb.def.dummy ? 0 : 1;
      ea.pos.x -= (dx / d) * push * wa;
      ea.pos.z -= (dz / d) * push * wa;
      eb.pos.x += (dx / d) * push * wb;
      eb.pos.z += (dz / d) * push * wb;
    }
  }
  for (const enemy of enemies) {
    pushOutOfWalls(enemy.pos, enemy.r);
    enemy.bar.position.set(enemy.pos.x, enemy.h + 0.5, enemy.pos.z);
    enemy.bar.quaternion.copy(camera.quaternion);
    const hpPct = Math.max(0, enemy.hp / enemy.maxHp);
    enemy.fg.scale.x = hpPct || 0.001;
    enemy.fg.position.x = (-(1 - hpPct) * enemy.w) / 2;
  }
}

export function animateEnemies(dt) {
  for (const enemy of enemies) {
    // Congelado o ralentizado: la animación también va más lenta
    enemy.c.mixer.update(enemy.slowT > 0 ? dt * enemy.slowMul : dt);
    enemy.c.lock -= dt;
  }
}
