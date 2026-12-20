/**
 * Modos extra:
 *  - Campo de práctica: muñecos y enemigos a elección para probar armas y habilidades
 *    (incluso las que aún no tienes). No da oro ni experiencia y no se puede morir.
 *  - Modo infinito: oleadas cada vez más difíciles, un jefe cada 5. Se guarda el récord
 *    (oleadas superadas) y se conserva lo ganado aunque caigas.
 */
import { ALL_LEVELS, levelAt } from "../data/worlds.js";
import { burst, fadeIn, ringPulse, showBanner } from "../fx/effects.js";
import { t } from "../i18n/index.js";
import { buildAbilityBar, invalidateHud, setMode } from "../ui/hud.js";
import { hidePanel, refreshPanel } from "../ui/overlay.js";
import { showEndlessResult } from "../ui/screens.js";
import { checkAchievements } from "./achievements.js";
import { clearEnemies, enemies, spawnEnemy } from "./enemies.js";
import { goFullscreen, prepareArena, toCamp, togglePause } from "./flow.js";
import { applyHeroStats, refreshHeroLook } from "./hero.js";
import { P, addStat } from "./progress.js";
import { collectAllCoins } from "./rewards.js";
import { saveGame } from "./save.js";
import { maybeElite } from "./surprises.js";
import { G, cooldowns, hero } from "./state.js";

// ---------- Campo de práctica ----------

export const practice = {
  infMana: true,
  takeDmg: false,
  total: 0,
  log: [],
};

let backup = null;
let bar = null;

// Los enemigos de práctica tienen la fuerza del último nivel desbloqueado
const practicePower = () => levelAt(P.unlocked).def.power;

export function startPractice() {
  backup = { weapon: P.weapon, abilVar: [...P.abilVar] };
  // La sala del trono del mundo 1: amplia y despejada
  const entry = levelAt(5);
  G.run = "practice";
  G.levelIdx = 5;
  G.power = practicePower();
  prepareArena(entry.def.layout, entry.def.theme, entry.world);
  G.maxAlive = 99;
  G.surprises = false;
  G.ambushDone = true;
  G.goblinT = -1;
  practice.total = 0;
  practice.log = [];
  for (let k = 0; k < 3; k++) {
    spawnDummy();
  }
  ensureBar();
  hidePanel();
  setMode("play");
  showBanner("🎯 " + t("practiceTitle"), t("practiceSub"), 2400);
  fadeIn();
  goFullscreen();
}

function spawnDummy() {
  if (enemies.filter((e) => e.def.dummy).length >= 8) {
    return;
  }
  const ang = Math.random() * Math.PI * 2;
  const near = { x: hero.pos.x + Math.cos(ang) * 6, z: hero.pos.z + Math.sin(ang) * 6 };
  spawnEnemy("dummy", 1, near);
}

function spawnFoe(type) {
  if (enemies.length >= 24) {
    return;
  }
  spawnEnemy(type, G.power);
}

/** Daño hecho en la práctica: total y daño por segundo (últimos 4 s). */
export function logPracticeDamage(amount) {
  practice.total += amount;
  practice.log.push([G.time, amount]);
  addStat("practiceDmg", amount);
}

export function practiceDps() {
  const now = G.time;
  while (practice.log.length && now - practice.log[0][0] > 4) {
    practice.log.shift();
  }
  if (!practice.log.length) {
    return 0;
  }
  const span = Math.max(1, now - practice.log[0][0]);
  return Math.round(practice.log.reduce((s, [, a]) => s + a, 0) / span);
}

export function practiceTick() {
  if (practice.infMana) {
    hero.mana = hero.maxMana;
  }
}

/** Cambios desde el menú de práctica: arma o variante de habilidad (aunque no la tengas). */
export function practiceWeapon(id) {
  P.weapon = id;
  refreshHeroLook();
  applyHeroStats(false);
  refreshPanel();
}

export function practiceVariant(idx, variant) {
  P.abilVar[idx] = variant ? 1 : 0;
  cooldowns[idx] = 0;
  buildAbilityBar();
  invalidateHud();
  refreshPanel();
}

export function practiceToggle(key) {
  practice[key] = !practice[key];
  refreshPanel();
}

/** Sale de la práctica: devuelve el arma y las habilidades que tenías. */
export function exitPractice(goCamp) {
  if (backup) {
    P.weapon = backup.weapon;
    P.abilVar = backup.abilVar;
    backup = null;
  }
  refreshHeroLook();
  applyHeroStats(false);
  clearEnemies();
  G.run = "level";
  buildAbilityBar();
  invalidateHud();
  if (goCamp) {
    toCamp(null, "hero");
  }
}

// Barra de botones en pantalla durante la práctica
function ensureBar() {
  if (bar) {
    return;
  }
  bar = document.createElement("div");
  bar.id = "practiceBar";
  const buttons = [
    ["dummy", "🎯", () => spawnDummy()],
    ["grunt", "👹", () => spawnFoe("grunt")],
    ["shooter", "🏹", () => spawnFoe("shooter")],
    ["brute", "🛡️", () => spawnFoe("brute")],
    ["clear", "🧹", () => clearFoes()],
    ["menu", "⚙", () => togglePause()],
  ];
  for (const [id, icon, fn] of buttons) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.pb = id;
    const ic = document.createElement("span");
    ic.textContent = icon;
    const lbl = document.createElement("small");
    btn.append(ic, lbl);
    btn.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (G.mode === "play" && G.run === "practice") {
        fn();
      }
    });
    bar.appendChild(btn);
  }
  document.body.appendChild(bar);
  labelBar();
}

export function labelBar() {
  if (!bar) {
    return;
  }
  for (const btn of bar.querySelectorAll("button")) {
    const label = t("pb_" + btn.dataset.pb);
    btn.querySelector("small").textContent = label;
    btn.title = label;
    btn.setAttribute("aria-label", label);
  }
}

function clearFoes() {
  for (const e of [...enemies]) {
    if (!e.def.dummy) {
      burst(e.pos, 0x9fd8ff, 8, 4);
    }
  }
  clearEnemies();
  practice.log = [];
  ringPulse(hero.pos, 0x9fd8ff, 4, 0.5);
}

// ---------- Modo infinito ----------

const BOSSES = ["boss", "boss2", "boss3", "boss4", "boss5", "boss6", "boss7", "boss8", "boss9", "boss10"];

export function startEndless() {
  // Arena: la sala del jefe de un mundo ya alcanzado, al azar
  const maxWi = levelAt(P.unlocked).wi;
  const arenas = ALL_LEVELS.filter((e) => e.def.boss && e.wi <= maxWi);
  const entry = arenas[Math.floor(Math.random() * arenas.length)] ?? levelAt(5);
  G.run = "endless";
  G.levelIdx = ALL_LEVELS.indexOf(entry);
  G.power = 1;
  prepareArena(entry.def.layout, entry.def.theme, entry.world);
  G.xpMul = 1;
  G.surprises = false;
  G.ambushDone = true;
  G.goblinT = -1;
  G.wave = 0;
  G.waveActive = false;
  G.waveT = 2.2;
  G.maxAlive = 6;
  G.prevBest = P.endlessBest;
  hidePanel();
  setMode("play");
  showBanner("♾ " + t("endlessTitle"), t("endlessSub", { n: P.endlessBest }), 2200);
  fadeIn();
  goFullscreen();
}

/** Fuerza de los enemigos en la oleada n: sube cada vez más rápido. */
export const wavePower = (n) => 0.85 + 0.13 * (n - 1) + 0.004 * (n - 1) ** 2;

function startWave(n) {
  G.wave = n;
  G.waveActive = true;
  G.power = wavePower(n);
  const isBoss = n % 5 === 0;
  let count = Math.min(34, 5 + Math.floor(n * 1.5));
  const queue = [];
  if (isBoss) {
    count = Math.ceil(count / 2);
  }
  for (let k = 0; k < count; k++) {
    const r = Math.random();
    const bruteP = n >= 4 ? Math.min(0.25, 0.05 + 0.015 * n) : 0;
    const shooterP = n >= 2 ? 0.3 : 0;
    queue.push(r < bruteP ? "brute" : r < bruteP + shooterP ? "shooter" : "grunt");
  }
  if (isBoss) {
    // El jefe sale el último (la cola se vacía desde el final)
    G.bossType = BOSSES[(n / 5 - 1) % BOSSES.length];
    G.bossInfo = { title: "waveBossTitle", sub: "waveBossSub" };
    queue.unshift("boss");
  } else {
    G.bossInfo = null;
  }
  G.queue = queue;
  // Desde la oleada 6 pueden salir enemigos de élite
  G.surprises = n >= 6;
  G.maxAlive = Math.min(12, 5 + Math.floor(n / 2));
  G.spawnT = 0.8;
  showBanner(
    (isBoss ? "☠ " : "⚔ ") + t("waveN", { n }),
    isBoss ? t("waveBossSub") : t("waveSub", { e: count }),
    1800,
  );
}

/** Enemigo recién salido en el modo infinito: los jefes con algo menos de vida. */
export function endlessSpawned(enemy) {
  if (enemy.type === "boss") {
    enemy.hp = enemy.maxHp = enemy.maxHp * 0.6;
  } else {
    maybeElite(enemy);
  }
}

export function endlessTick(dt) {
  if (G.mode !== "play") {
    return;
  }
  if (G.waveActive) {
    if (!G.queue.length && !enemies.length) {
      G.waveActive = false;
      G.waveT = 3.5;
      const bonus = 10 + 4 * G.wave;
      P.gold += bonus;
      G.runGold += bonus;
      addStat("goldEarned", bonus);
      P.endlessBest = Math.max(P.endlessBest, G.wave);
      hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.25);
      hero.mana = Math.min(hero.maxMana, hero.mana + hero.maxMana * 0.5);
      ringPulse(hero.pos, 0xf0d68a, 4, 0.7);
      showBanner(t("waveCleared", { n: G.wave }), t("waveBonus", { g: bonus }), 2000);
      checkAchievements();
      saveGame();
    }
    return;
  }
  G.waveT -= dt;
  if (G.waveT <= 0) {
    startWave(G.wave + 1);
  }
}

export const wavesDone = () => G.wave - (G.waveActive ? 1 : 0);

/** Fin de la partida infinita: "dead" (caíste), "quit" (abandonar) o "menu" (botón de casa). */
export function endEndless(reason) {
  if (G.run !== "endless") {
    return;
  }
  collectAllCoins();
  const waves = Math.max(0, wavesDone());
  P.endlessBest = Math.max(P.endlessBest, waves);
  addStat("endlessRuns");
  const result = {
    waves,
    kills: G.runKills,
    gold: G.runGold,
    xp: G.runXp,
    record: waves > (G.prevBest ?? 0),
    best: P.endlessBest,
  };
  G.run = "level";
  checkAchievements();
  saveGame();
  if (reason === "menu") {
    return;
  }
  clearEnemies();
  setMode("story");
  showEndlessResult(result, () => toCamp(null, "map"));
}

