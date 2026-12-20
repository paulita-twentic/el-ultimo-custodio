/**
 * Punto de entrada: arranca el juego, carga los modelos y lanza el bucle principal.
 * También expone window.__game, un acceso de depuración (con ?test el bucle no arranca solo).
 */
import "./styles/main.css";
import { Clock } from "three";
import { loadModels } from "./core/models.js";
import { loadEnvModels } from "./world/envModels.js";
import { adaptQuality, canvas, quality, renderFrame, resizeRenderer } from "./core/scene.js";
import { IS_TOUCH, TEST_MODE } from "./core/utils.js";
import { LAYOUTS } from "./data/layouts.js";
import { WORLDS } from "./data/worlds.js";
import { castAbility } from "./game/abilities.js";
import * as Modes from "./game/modes.js";
import { damageEnemy } from "./game/enemies.js";
import { enemies } from "./game/enemies.js";
import * as Flow from "./game/flow.js";
import { tick, toMenu } from "./game/flow.js";
import { initHero } from "./game/hero.js";
import { initInput } from "./game/input.js";
import * as Progress from "./game/progress.js";
import { P } from "./game/progress.js";
import { hasSave, loadGame, loadLang, saveGame } from "./game/save.js";
import { G, cooldowns, hero, mouse, moveInput } from "./game/state.js";
import { detectLang, onLangChange, setLang, t, translateDom } from "./i18n/index.js";
import { campTab, nextIdx } from "./ui/camp.js";
import { buildAbilityBar, invalidateHud, updateHud } from "./ui/hud.js";
import { updateMobaHud } from "./ui/mobaHud.js";
import { refreshPanel } from "./ui/overlay.js";
import { askGoHome } from "./ui/screens.js";
import { labelBar } from "./game/modes.js";
import { level, lineOfSight } from "./world/level.js";

function render() {
  updateHud();
  updateMobaHud();
  renderFrame(hero.pos);
}

async function main() {
  if (IS_TOUCH) {
    document.body.classList.add("touch");
  }
  document.body.prepend(canvas);
  setLang(loadLang() ?? detectLang());
  translateDom();
  // Botón de casa: vuelve al menú principal (con confirmación); etiquetas accesibles en el idioma actual
  const labelCorner = () => {
    document.getElementById("homeBtn")?.setAttribute("aria-label", t("mainMenu"));
    document.getElementById("pauseBtn")?.setAttribute("aria-label", t("paused"));
  };
  labelCorner();
  document.getElementById("homeBtn")?.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    askGoHome();
  });
  onLangChange(() => {
    labelCorner();
    labelBar();
    translateDom();
    buildAbilityBar();
    invalidateHud();
    refreshPanel();
  });
  resizeRenderer();
  addEventListener("resize", resizeRenderer);
  buildAbilityBar();
  initInput();
  await Promise.all([loadModels(), loadEnvModels()]);
  initHero();
  toMenu();
  window.__game = {
    tick: tick,
    render: render,
    h: hero,
    enemies: enemies,
    input: moveInput,
    mouse: mouse,
    cds: cooldowns,
    cast: castAbility,
    G: G,
    get P() {
      return P;
    },
    Progress,
    Flow,
    Modes,
    hit: damageEnemy,
    LAYOUTS: LAYOUTS,
    WORLDS: WORLDS,
    los: lineOfSight,
    campTab: campTab,
    nextIdx: nextIdx,
    saveGame: saveGame,
    loadGame: loadGame,
    hasSave: hasSave,
    quality: quality,
    get level() {
      return level();
    },
    get state() {
      return G.mode;
    },
    get cleared() {
      return G.cleared;
    },
    get queue() {
      return G.queue;
    },
  };
  if (TEST_MODE) {
    render();
    return;
  }
  const clock = new Clock();
  const loop = () => {
    const rawDt = clock.getDelta();
    adaptQuality(rawDt, G.mode === "play");
    tick(Math.min(rawDt, 0.05));
    render();
    requestAnimationFrame(loop);
  };
  loop();
}

main().catch((err) => {
  console.error(err);
  const panel = document.getElementById("panel");
  if (panel) {
    panel.innerHTML = `<h2>Error</h2><p>${String(err?.message ?? err)}</p>`;
  }
});
