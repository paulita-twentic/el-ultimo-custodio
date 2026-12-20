/**
 * El héroe: creación, estadísticas, movimiento, ataque automático y daño recibido.
 */
import { HERO_HEIGHT, createCharacter, heroModelKey, playAnim, turnTowards } from "../core/models.js";
import { CanvasTexture, Mesh, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from "three";
import { glowMaterial, scene } from "../core/scene.js";
import { IS_TOUCH, dist2D } from "../core/utils.js";
import { floatText, hurtFlash, lightning } from "../fx/effects.js";
import { level, lineOfSight, pushOutOfWalls } from "../world/level.js";
import { damageEnemy, enemies, nearestEnemy } from "./enemies.js";
import { enterPortal, heroDown } from "./flow.js";
import { applyLook } from "./heroLook.js";
import { P, computeStats } from "./progress.js";
import { setMagic, spawnProjectile } from "./projectiles.js";
import { skillAimDirection, updateSkillIndicator } from "./skillAim.js";
import { G, aimInput, cooldowns, hero, mouse, moveInput } from "./state.js";
import { practice } from "./modes.js";

export function damageHero(amount) {
  // En el campo de práctica solo se recibe daño si se activa en su menú
  if (G.run === "practice" && !practice.takeDmg) {
    return;
  }
  if (!(hero.invuln > 0 || G.mode !== "play")) {
    amount = Math.max(1, Math.round(amount * (1 - hero.armor)));
    // El escudo arcano absorbe el daño antes que la vida
    if (hero.shieldT > 0 && hero.shield > 0) {
      const absorbed = Math.min(hero.shield, amount);
      hero.shield -= absorbed;
      amount -= absorbed;
      floatText(hero.pos, 3.4, "⛨" + absorbed, "#9fd8ff");
      if (amount <= 0) {
        return;
      }
    }
    hero.hp -= amount;
    G.tookDamage = true;
    floatText(hero.pos, 3, "-" + amount, "#ff5a5a");
    hurtFlash();
    if (hero.hp <= 0 && G.run === "practice") {
      hero.hp = hero.maxHp;
      floatText(hero.pos, 3.6, "↻", "#7fff9a", true);
    } else if (hero.hp <= 0) {
      hero.hp = 0;
      heroDown();
    }
  }
}

export function initHero() {
  const key = heroModelKey(P.look);
  hero.c = createCharacter(key, HERO_HEIGHT[key]);
  hero.pos = hero.c.root.position;
  scene.add(hero.c.root);
  refreshHeroLook();
  applyHeroStats(false);
}

// Aplica al héroe en juego el aspecto, el arma y el color de magia del progreso
export function refreshHeroLook() {
  const key = heroModelKey(P.look);
  if (hero.c.key !== key) {
    // Cambio de modelo (maga / mago clásico): nuevo personaje en el mismo sitio
    const old = hero.c;
    const ch = createCharacter(key, HERO_HEIGHT[key]);
    ch.root.position.copy(old.root.position);
    ch.root.rotation.y = old.root.rotation.y;
    ch.root.visible = old.root.visible;
    old.mixer.stopAllAction();
    scene.remove(old.root);
    scene.add(ch.root);
    hero.c = ch;
    hero.pos = ch.root.position;
  }
  applyLook(hero.c, P.look, P.weapon);
  setMagic(P.look.magic);
}

export function applyHeroStats(heal) {
  const st = computeStats();
  const prevMax = hero.maxHp || st.hp;
  Object.assign(hero, {
    maxHp: st.hp,
    maxMana: st.mana,
    regen: st.regen,
    atk: st.atk,
    atkCd: st.atkCd,
    speed: st.speed,
    range: st.range,
    abil: st.abil,
    cdr: st.cdr,
    ls: st.ls,
    armor: st.armor,
    lantern: st.lantern,
    orb: st.orb,
    feather: st.feather,
    weaponHit: st.weaponHit,
  });
  if (heal) {
    hero.hp = Math.min(
      hero.maxHp,
      (hero.hp ?? hero.maxHp) + (hero.maxHp - prevMax) + hero.maxHp * 0.25,
    );
    hero.mana = hero.maxMana;
  }
}

export function resetHero() {
  refreshHeroLook();
  applyHeroStats(false);
  hero.hp = hero.maxHp;
  hero.mana = hero.maxMana;
  hero.atkT = 0;
  hero.invuln = 0;
  hero.shield = 0;
  hero.shieldT = 0;
  hero.faceT = 0;
  hero.target = null;
  hero.fx = 0;
  hero.fz = 1;
  cooldowns.fill(0);
  hero.c.root.visible = true;
  hero.c.root.rotation.y = 0;
  hero.c.cur = "";
  hero.c.mixer.stopAllAction();
  playAnim(hero.c, "idle");
}

// Enemigo visible más cercano dentro de un cono de ±25° en la dirección del joystick de apuntado
function aimAssistTarget() {
  let best = null;
  let bestD = 1e9;
  for (const enemy of enemies) {
    if (!enemy.alive || enemy.born > 0) {
      continue;
    }
    const dx = enemy.pos.x - hero.pos.x;
    const dz = enemy.pos.z - hero.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d - enemy.r > hero.range || (dx * aimInput.x + dz * aimInput.z) / d < 0.9) {
      continue;
    }
    if (d < bestD && lineOfSight(hero.pos, enemy.pos)) {
      bestD = d;
      best = enemy;
    }
  }
  return best;
}

// Línea de tiro en el suelo mientras se usa el joystick de apuntado
let aimLine = null;

function aimLineTexture() {
  const W = 64;
  const H = 128;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  const fill = ctx.createLinearGradient(0, 0, W, 0);
  fill.addColorStop(0, "rgba(94,240,255,.0)");
  fill.addColorStop(0.12, "rgba(94,240,255,.85)");
  fill.addColorStop(0.18, "rgba(94,240,255,.12)");
  fill.addColorStop(0.82, "rgba(94,240,255,.12)");
  fill.addColorStop(0.88, "rgba(94,240,255,.85)");
  fill.addColorStop(1, "rgba(94,240,255,.0)");
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(190,250,255,.9)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(W * 0.3, H * 0.35);
  ctx.lineTo(W * 0.5, H * 0.6);
  ctx.lineTo(W * 0.7, H * 0.35);
  ctx.stroke();
  const tex = new CanvasTexture(cv);
  tex.wrapT = RepeatWrapping;
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function updateAimLine(show) {
  if (!aimLine) {
    if (!show) {
      return;
    }
    // Indicador de habilidad estilo MOBA: dos bordes cian brillantes con flechas dentro
    const geo = new PlaneGeometry(0.9, 1);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, 0.5);
    const mat = glowMaterial(0xffffff, 0.9, true);
    mat.map = aimLineTexture();
    aimLine = new Mesh(geo, mat);
    aimLine.renderOrder = 3;
    scene.add(aimLine);
  }
  aimLine.visible = show;
  if (show) {
    const enemy = aimAssistTarget();
    const len = enemy ? Math.max(1, dist2D(hero.pos, enemy.pos)) : hero.range;
    aimLine.position.set(hero.pos.x, 0.13, hero.pos.z);
    aimLine.rotation.y = enemy
      ? Math.atan2(enemy.pos.x - hero.pos.x, enemy.pos.z - hero.pos.z)
      : Math.atan2(aimInput.x, aimInput.z);
    aimLine.scale.set(1, 1, len);
    // Las flechas se repiten según el largo para no estirarse
    aimLine.material.map.repeat.set(1, len / 1.6);
  }
}

export function aimDirection() {
  // Habilidad apuntada arrastrando su botón (móvil)
  const skill = IS_TOUCH ? skillAimDirection() : null;
  if (skill) {
    return skill;
  }
  let tx;
  let tz;
  if (IS_TOUCH && aimInput.active) {
    // Con el joystick de apuntado, las habilidades van hacia donde apunta
    const enemy = aimAssistTarget();
    tx = enemy ? enemy.pos.x : hero.pos.x + aimInput.x * 8;
    tz = enemy ? enemy.pos.z : hero.pos.z + aimInput.z * 8;
  } else if (IS_TOUCH) {
    // En táctil se apunta al objetivo fijado con un toque o, si no hay, al enemigo más cercano
    const enemy = hero.target?.alive ? hero.target : nearestEnemy(hero.pos, 15);
    if (enemy) {
      tx = enemy.pos.x;
      tz = enemy.pos.z;
    } else {
      tx = hero.pos.x + hero.fx * 6;
      tz = hero.pos.z + hero.fz * 6;
    }
  } else {
    tx = mouse.x;
    tz = mouse.z;
  }
  const dx = tx - hero.pos.x;
  const dz = tz - hero.pos.z;
  const len = Math.hypot(dx, dz) || 1;
  return {
    dx: dx / len,
    dz: dz / len,
    d: len,
  };
}

export function updateHero(dt) {
  hero.atkT -= dt;
  hero.invuln -= dt;
  hero.shieldT -= dt;
  hero.faceT -= dt;
  hero.mana = Math.min(hero.maxMana, hero.mana + hero.regen * dt);
  for (let k = 0; k < 4; k++) {
    cooldowns[k] = Math.max(0, cooldowns[k] - dt);
  }
  let mx = moveInput.x;
  let mz = moveInput.z;
  const mag = Math.hypot(mx, mz);
  const moving = mag > 0.01;
  if (moving) {
    const scale = Math.min(1, mag) / mag;
    mx *= scale;
    mz *= scale;
    hero.pos.x += mx * hero.speed * dt;
    hero.pos.z += mz * hero.speed * dt;
    pushOutOfWalls(hero.pos, hero.r);
    if (hero.faceT <= 0) {
      hero.fx = mx / Math.hypot(mx, mz);
      hero.fz = mz / Math.hypot(mx, mz);
    }
  }
  if (
    hero.target &&
    (!hero.target.alive ||
      dist2D(hero.pos, hero.target.pos) - hero.target.r > hero.range ||
      !lineOfSight(hero.pos, hero.target.pos))
  ) {
    hero.target = null;
  }
  // Joystick de apuntado: mientras se apunta no hay disparo automático y se ve la línea de tiro;
  // al soltar sale un disparo en esa dirección (ayudado por el enemigo de esa dirección).
  // En ordenador, ataque automático al objetivo fijado o al más cercano; en móvil no hay disparo automático.
  const aiming = IS_TOUCH && aimInput.active;
  const shot = IS_TOUCH ? aimInput.shot : null;
  if (shot) {
    shot.t -= dt;
    if (shot.t <= 0) {
      aimInput.shot = null;
    }
  }
  updateAimLine(aiming);
  updateSkillIndicator();
  let target = null;
  let aimed = false;
  if (shot && hero.atkT <= 0) {
    aimInput.shot = null;
    aimed = !shot.auto;
    if (aimed) {
      aimInput.x = shot.x;
      aimInput.z = shot.z;
      target = aimAssistTarget();
    } else {
      target = hero.target || nearestEnemy(hero.pos, hero.range);
    }
  } else if (!IS_TOUCH) {
    // En el ordenador, ataque automático. En móvil solo se dispara al soltar el joystick de apuntado
    target = hero.target || nearestEnemy(hero.pos, hero.range);
  }
  if ((target || aimed) && hero.atkT <= 0) {
    hero.atkT = hero.atkCd;
    let nx = aimInput.x;
    let nz = aimInput.z;
    if (target) {
      const d = dist2D(hero.pos, target.pos) || 1;
      nx = (target.pos.x - hero.pos.x) / d;
      nz = (target.pos.z - hero.pos.z) / d;
    }
    hero.fx = nx;
    hero.fz = nz;
    hero.faceT = 0.3;
    if (!moving) {
      playAnim(hero.c, "attack", true, 2.4);
    }
    const hit = hero.weaponHit ?? {};
    spawnProjectile("small", hero.pos, nx, nz, 21, 1.2, hero.atk, {
      homing: target ?? null,
      burn: hit.burn,
      burnTime: hit.burnTime,
      slow: hit.slow,
      slowTime: hit.slowTime,
      pierceLeft: hit.pierce ?? 0,
    });
    if (target && hero.orb && ++G.orbCount % 3 === 0) {
      const chained = enemies
        .filter((e) => e !== target && e.born <= 0 && dist2D(e.pos, target.pos) < 7)
        .sort((a, b) => dist2D(a.pos, target.pos) - dist2D(b.pos, target.pos))
        .slice(0, 2);
      for (const e of chained) {
        lightning(target.pos, e.pos);
        damageEnemy(e, hero.atk, true);
      }
      if (chained.length) {
        lightning(hero.pos, target.pos);
      }
    }
  }
  if (aiming) {
    hero.fx = aimInput.x;
    hero.fz = aimInput.z;
    hero.faceT = 0.2;
  }
  turnTowards(hero.c.root, Math.atan2(hero.fx, hero.fz), dt, 18);
  if (moving && hero.c.lock > 0 && hero.c.cur === "attack") {
    hero.c.lock = 0;
  }
  if (hero.c.lock <= 0) {
    playAnim(hero.c, moving ? "run" : "idle");
  }
  if (G.cleared && dist2D(hero.pos, level().portal) < 1.5) {
    enterPortal();
  }
}
