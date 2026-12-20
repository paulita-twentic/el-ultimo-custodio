/**
 * Flujo del juego: menú, campamento, empezar/terminar niveles, muerte, pausa y el tick de cada frame.
 */
import { playAnim } from "../core/models.js";
import { IS_TOUCH, TEST_MODE, shuffle } from "../core/utils.js";
import { LAYOUTS } from "../data/layouts.js";
import { THEMES } from "../data/themes.js";
import { ALL_LEVELS, levelAt } from "../data/worlds.js";
import {
  burst,
  clearEffects,
  fadeIn,
  hideBanner,
  ringPulse,
  showBanner,
  updateEffects,
} from "../fx/effects.js";
import { t } from "../i18n/index.js";
import { showCamp } from "../ui/camp.js";
import { buildAbilityBar, invalidateHud, setMode } from "../ui/hud.js";
import { hidePanel } from "../ui/overlay.js";
import {
  showDeath,
  showIntro,
  showLevelStory,
  showMainMenu,
  showPause,
  showWorldDone,
} from "../ui/screens.js";
import { buildLevel, level } from "../world/level.js";
import { updateFlowFields } from "../world/navigation.js";
import { clearMeteors, updateMeteors } from "./abilities.js";
import { animateEnemies, clearEnemies, enemies, spawnEnemy, updateEnemies } from "./enemies.js";
import { resetHero, updateHero } from "./hero.js";
import { P, freshProgress, restoreSnapshot, setProgress, takeSnapshot } from "./progress.js";
import { clearProjectiles, updateProjectiles } from "./projectiles.js";
import { clearCoins, collectAllCoins, updateCoins } from "./rewards.js";
import { clearSurprises, maybeElite, setupSurprises, tryAmbush, updateSurprises } from "./surprises.js";
import { deleteSave, loadGame, saveGame } from "./save.js";
import { G, hero, moveInput } from "./state.js";
import { checkAchievements } from "./achievements.js";
import { addStat } from "./progress.js";
import { endEndless, endlessSpawned, endlessTick, exitPractice, practiceTick } from "./modes.js";

// Mundo del nivel que se está jugando (o del último elegido)
export const world = () => levelAt(G.levelIdx).world;

const lastLevel = ALL_LEVELS.length - 1;

export function resetWorld() {
  hideBanner();
  clearEnemies();
  clearProjectiles();
  clearMeteors();
  clearEffects();
  clearCoins();
  clearSurprises();
  moveInput.x = moveInput.z = 0;
}

export function showBackdrop() {
  resetWorld();
  buildLevel(LAYOUTS.pillars, THEMES.crypt);
  resetHero();
  hero.pos.set(level().spawn.x, 0, level().spawn.z);
  G.cleared = false;
}

export function toMenu() {
  setMode("menu");
  showBackdrop();
  showMainMenu();
}

export function newGame() {
  deleteSave();
  setProgress(freshProgress());
  setMode("story");
  showIntro(() => toCamp());
}

export function continueGame() {
  if (!loadGame()) {
    newGame();
    return;
  }
  toCamp();
}

export function toCamp(msg = null, tab = "map") {
  // Partidas de antes de los mundos 2 y 3: superar un nivel desbloquea el siguiente
  for (const idx of P.cleared) {
    P.unlocked = Math.max(P.unlocked, idx + 1);
  }
  P.unlocked = Math.min(P.unlocked, lastLevel);
  G.run = "level";
  checkAchievements();
  saveGame();
  if (G.mode !== "camp") {
    showBackdrop();
    fadeIn();
  }
  setMode("camp");
  showCamp(msg, tab);
}

export function beginLevel(idx) {
  if (!(idx > P.unlocked)) {
    setMode("story");
    hideBanner();
    showLevelStory(idx, () => startLevel(idx));
  }
}

/**
 * Prepara un escenario para jugar: limpia el anterior, construye el mapa y coloca al héroe.
 * La usan los niveles, el campo de práctica y el modo infinito.
 */
export function prepareArena(layout, theme, wdef = {}) {
  resetWorld();
  G.cleared = false;
  G.featherUsed = false;
  G.orbCount = 0;
  G.runXp = 0;
  G.runGold = 0;
  G.runKills = 0;
  G.tookDamage = false;
  G.bossInfo = null;
  G.foeTint = wdef.foeTint;
  G.xpMul = wdef.xpMul ?? 1;
  buildLevel(LAYOUTS[layout], THEMES[theme]);
  // Las habilidades elegidas en el campamento pueden haber cambiado
  buildAbilityBar();
  invalidateHud();
  resetHero();
  hero.pos.set(level().spawn.x, 0, level().spawn.z);
  updateFlowFields(hero.pos);
  G.queue = [];
}

export function goFullscreen() {
  if (IS_TOUCH && !TEST_MODE) {
    try {
      document.documentElement
        .requestFullscreen?.()
        .then(() => screen.orientation.lock?.("landscape"))
        .catch(() => {});
    } catch {}
  }
}

export function startLevel(idx) {
  const { def, world: wdef } = levelAt(idx);
  takeSnapshot();
  G.run = "level";
  G.levelIdx = idx;
  G.power = def.power;
  G.bossType = def.boss?.type;
  prepareArena(def.layout, def.theme, wdef);
  G.bossInfo = def.boss ?? null;
  G.maxAlive = def.maxAlive;
  setupSurprises(def, wdef.extraSurprises);
  const queue = [];
  for (const [type, count] of Object.entries(def.foes)) {
    for (let k = 0; k < count; k++) {
      queue.push(type);
    }
  }
  shuffle(queue);
  if (def.boss) {
    queue.unshift("boss");
  }
  G.queue = queue;
  G.spawnT = 1.1;
  hidePanel();
  setMode("play");
  showBanner(t(def.name), t(wdef.name));
  fadeIn();
  goFullscreen();
}

function onLevelCleared() {
  G.cleared = true;
  level().portalMesh.visible = true;
  clearProjectiles(true);
  ringPulse(level().portal, 0xf0d68a, 4, 0.8);
  burst(level().portal, 0xf0d68a, 30, 8);
  showBanner(t("levelCleared"), t("enterPortal"));
}

export function enterPortal() {
  if (G.mode !== "play") {
    return;
  }
  collectAllCoins();
  const idx = G.levelIdx;
  const { def, wi } = levelAt(idx);
  let bonus = 0;
  if (!G.tookDamage) {
    addStat("flawless");
  }
  if (!P.cleared.includes(idx)) {
    bonus = def.bonus;
    P.gold += bonus;
    addStat("goldEarned", bonus);
    P.cleared.push(idx);
  }
  P.unlocked = Math.max(P.unlocked, Math.min(idx + 1, lastLevel));
  if (def.boss) {
    // bonus > 0 solo la primera vez que se supera; el mundo 1 también mira worldDone (partidas antiguas)
    const firstTime = wi === 0 ? !P.worldDone : bonus > 0;
    if (wi === 0) {
      P.worldDone = true;
    }
    saveGame();
    if (firstTime) {
      setMode("won");
      hideBanner();
      showWorldDone(wi, () =>
        toCamp({
          kind: "done",
          gold: bonus,
        }),
      );
      return;
    }
  }
  toCamp({
    kind: "done",
    gold: bonus,
  });
}

export function heroDown() {
  if (hero.feather && !G.featherUsed) {
    G.featherUsed = true;
    hero.hp = hero.maxHp * 0.5;
    hero.invuln = 2;
    ringPulse(hero.pos, 0xff9a3a, 5, 0.8);
    burst(hero.pos, 0xffb04a, 50, 10);
    showBanner("🪶", t("revive"));
    return;
  }
  addStat("deaths");
  setMode("dead");
  playAnim(hero.c, "die", true);
  hero.c.lock = 1e9;
  burst(hero.pos, 0x7ff6ff, 40, 10);
  moveInput.x = moveInput.z = 0;
  if (G.run === "endless") {
    // En el modo infinito se conserva lo ganado: la partida termina aquí
    collectAllCoins();
    setTimeout(() => endEndless("dead"), TEST_MODE ? 0 : 1300);
    return;
  }
  clearCoins();
  restoreSnapshot();
  saveGame();
  setTimeout(
    () =>
      showDeath(() =>
        toCamp({
          kind: "dead",
        }),
      ),
    TEST_MODE ? 0 : 1300,
  );
}

// Botón de casa: deja el nivel (como abandonar: se pierde lo ganado en él) y vuelve al menú principal
export function quitToMenu() {
  if (G.run === "practice") {
    exitPractice(false);
  } else if (G.run === "endless") {
    endEndless("menu");
  } else if (G.mode === "play" || G.mode === "pause") {
    restoreSnapshot();
  }
  G.run = "level";
  saveGame();
  toMenu();
}

export function abandonLevel() {
  if (G.run === "practice") {
    exitPractice(true);
    return;
  }
  if (G.run === "endless") {
    endEndless("quit");
    return;
  }
  restoreSnapshot();
  toCamp(null);
}

export function togglePause() {
  if (G.mode === "play") {
    setMode("pause");
    moveInput.x = moveInput.z = 0;
    showPause();
  } else if (G.mode === "pause") {
    hidePanel();
    setMode("play");
  }
}

export function tick(dt) {
  if (
    (IS_TOUCH && !TEST_MODE && innerHeight > innerWidth) ||
    G.mode === "pause" ||
    G.mode === "load"
  ) {
    return;
  }
  G.time += dt;
  if (G.mode === "play") {
    updateHero(dt);
    G.flowT -= dt;
    if (G.flowT <= 0) {
      G.flowT = 0.2;
      updateFlowFields(hero.pos);
    }
    // El temporizador de aparición solo avanza si quedan enemigos por salir y hay hueco
    const canSpawn = G.queue.length && enemies.length < G.maxAlive;
    if (canSpawn) {
      G.spawnT -= dt;
    }
    if (canSpawn && G.spawnT <= 0) {
      const type = G.queue.pop();
      const foe = spawnEnemy(type, G.power);
      if (G.run === "endless") {
        endlessSpawned(foe);
      } else {
        maybeElite(foe);
      }
      if (type === "boss" && G.bossInfo) {
        showBanner(t(G.bossInfo.title), t(G.bossInfo.sub), 2600);
      }
      G.spawnT = 0.45;
    }
    updateEnemies(dt);
    updateProjectiles(dt);
    updateMeteors(dt);
    updateCoins(dt);
    updateSurprises(dt);
    if (G.run === "endless") {
      endlessTick(dt);
    } else if (G.run === "practice") {
      practiceTick(dt);
    } else if (G.mode === "play" && !G.cleared && !G.queue.length && !enemies.length && !tryAmbush()) {
      onLevelCleared();
    }
  }
  hero.c.mixer.update(dt);
  hero.c.lock -= dt;
  animateEnemies(dt);
  updateEffects(dt);
  const lvl = level();
  lvl.motes.position.y = Math.sin(G.time * 0.6) * 0.4;
  lvl.motes.rotation.y = Math.sin(G.time * 0.1) * 0.05;
  for (const glow of lvl.glows) {
    if (glow.mesh) {
      glow.mesh.rotation.y = G.time;
      glow.mesh.position.y = glow.y + Math.sin(G.time * 2 + glow.x) * 0.15;
    }
  }
  if (lvl.portalMesh.visible) {
    lvl.disc.rotation.z = G.time * 2;
    lvl.portalMesh.rotation.y = Math.sin(G.time) * 0.4;
  }
}
