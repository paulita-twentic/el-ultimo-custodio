/**
 * Recompensas: monedas que caen, experiencia y efectos al matar enemigos.
 */
import { CylinderGeometry, Mesh } from "three";
import { scene, solidMaterial } from "../core/scene.js";
import { dist2D, rand } from "../core/utils.js";
import { burst, floatText, ringPulse, showBanner } from "../fx/effects.js";
import { t } from "../i18n/index.js";
import { applyHeroStats } from "./hero.js";
import { P, addStat, addXp } from "./progress.js";
import { G, hero } from "./state.js";

const coins = [];

const coinGeo = new CylinderGeometry(0.28, 0.28, 0.08, 14);

const coinMat = solidMaterial(0xf2c24a, 0.6);

export function dropCoin(pos, value) {
  const mesh = new Mesh(coinGeo, coinMat);
  mesh.position.set(pos.x, 1, pos.z);
  mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true;
  scene.add(mesh);
  const ang = rand(0, Math.PI * 2);
  coins.push({
    m: mesh,
    value: value,
    vx: Math.cos(ang) * 2.5,
    vy: 6,
    vz: Math.sin(ang) * 2.5,
    t: 0,
  });
}

function collectCoin(coin) {
  P.gold += coin.value;
  G.runGold += coin.value;
  addStat("goldEarned", coin.value);
  floatText(hero.pos, 3.4, "+" + coin.value + " 🪙", "#ffd24a");
  burst(hero.pos, 0xffd24a, 4, 3, 1.4);
  scene.remove(coin.m);
}

export function updateCoins(dt) {
  for (let k = coins.length - 1; k >= 0; k--) {
    const coin = coins[k];
    const p = coin.m.position;
    coin.t += dt;
    coin.m.rotation.z += dt * 5;
    const d = dist2D(p, hero.pos);
    if (coin.t > 0.5 && (d < 3.5 || G.cleared)) {
      const pull = Math.max(10, 22 - d) * dt;
      p.x += ((hero.pos.x - p.x) / (d || 1)) * Math.min(pull, d);
      p.z += ((hero.pos.z - p.z) / (d || 1)) * Math.min(pull, d);
      p.y += (1.2 - p.y) * Math.min(1, dt * 8);
      if (d < 0.8) {
        collectCoin(coin);
        coins.splice(k, 1);
      }
    } else {
      coin.vy -= 20 * dt;
      p.x += coin.vx * dt;
      p.z += coin.vz * dt;
      p.y = Math.max(0.3, p.y + coin.vy * dt);
      if (p.y <= 0.3) {
        coin.vx *= 0.8;
        coin.vz *= 0.8;
        coin.vy = 0;
      }
    }
  }
}

export function collectAllCoins() {
  for (const coin of coins) {
    collectCoin(coin);
  }
  coins.length = 0;
}

export function clearCoins() {
  for (const coin of coins) {
    scene.remove(coin.m);
  }
  coins.length = 0;
}

function gainXp(amount) {
  G.runXp += amount;
  if (addXp(amount)) {
    applyHeroStats(true);
    ringPulse(hero.pos, 0xf0d68a, 3.5, 0.7);
    burst(hero.pos, 0xf0d68a, 30, 8);
    showBanner(
      t("levelUp", {
        n: P.heroLevel,
      }),
      t("levelUpSub"),
    );
  }
}

export function onEnemyKilled(enemy) {
  // En el campo de práctica no se gana nada
  if (G.run === "practice") {
    return;
  }
  G.runKills++;
  addStat("kills");
  if (enemy.type === "boss") {
    addStat("bosses");
  }
  if (enemy.elite) {
    addStat("elites");
  }
  if (enemy.flee) {
    addStat("goblins");
  }
  gainXp(enemy.xp);
  dropCoin(enemy.pos, enemy.gold);
  if (hero.lantern) {
    hero.hp = Math.min(hero.maxHp, hero.hp + 4);
    hero.mana = Math.min(hero.maxMana, hero.mana + 4);
  }
}
