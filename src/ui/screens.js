/**
 * Pantallas: menú principal, controles, introducción, historia de nivel, pausa, muerte y fin de mundo.
 */
import { IS_TOUCH } from "../core/utils.js";
import { WORLDS, levelAt } from "../data/worlds.js";
import { abandonLevel, continueGame, newGame, quitToMenu, toCamp, togglePause } from "../game/flow.js";
import { readSave } from "../game/save.js";
import { G } from "../game/state.js";
import { t } from "../i18n/index.js";
import { ABILITIES, ALT_ABILITIES, abName } from "../data/abilities.js";
import { WEAPONS, weaponName } from "../data/weapons.js";
import { P } from "../game/progress.js";
import { practice, practiceToggle, practiceVariant, practiceWeapon, wavesDone } from "../game/modes.js";
import { bindButtons, langButtons, para, showPanel } from "./overlay.js";

function showConfirm(text, okLabel, onYes, onNo) {
  showPanel(
    () => `<p style="font-size:17px;color:#e9e4d4">${text}</p>
    <div class="btns"><button class="alt" id="no">${t("cancel")}</button><button class="go" id="yes">${okLabel}</button></div>`,
    (root) =>
      bindButtons(root, {
        yes: onYes,
        no: onNo,
      }),
  );
}

export function showMainMenu() {
  showPanel(
    () => {
      const save = readSave();
      const saveInfo = save
        ? `<p class="saveinfo">${t("savedInfo", {
            lvl: save.heroLevel,
            level: t(levelAt(save.unlocked).def.name),
          })}</p>`
        : "";
      return `<h1>${t("title")}</h1><div class="sub">${t("subtitle")}</div>${saveInfo}
      <div class="btns col">
        ${save ? `<button class="go" id="cont">${t("continue")}</button>` : ""}
        <button class="${save ? "alt" : "go"}" id="new">${t("newGame")}</button>
        <button class="alt" id="ctl">${t("controls")}</button>
      </div>
      ${langButtons()}
      <small class="credit">${t("credit")}</small>`;
    },
    (root) =>
      bindButtons(root, {
        cont: () => continueGame(),
        new: () =>
          readSave()
            ? showConfirm(t("newGameConfirm"), t("newGameConfirmBtn"), newGame, showMainMenu)
            : newGame(),
        ctl: () => showControls(showMainMenu),
      }),
  );
}

function controlsHtml() {
  return IS_TOUCH
    ? `<div class="keys">
      <span><kbd>◉</kbd></span><span>${t("ctlTouchMove")}</span>
      <span><kbd>➶</kbd></span><span>${t("ctlTouchAim")}</span>
      <span><kbd>✦</kbd></span><span>${t("ctlTouchAbil")}</span>
      <span><kbd>❚❚</kbd></span><span>${t("ctlTouchPause")}</span></div>`
    : `<div class="keys">
    <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span><span>${t("ctlMove")}</span>
    <span><kbd>${t("ctlMouse")}</kbd></span><span>${t("ctlAim")}</span>
    <span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd></span><span>${t("ctlAbil")}</span>
    <span><kbd>Esc</kbd></span><span>${t("ctlPause")}</span></div>`;
}

function showControls(onBack) {
  showPanel(
    () => `<h2>${t("controls")}</h2>${controlsHtml()}${para("ctlAuto")}
    <div class="btns"><button class="go" id="back">${t("back")}</button></div>`,
    (root) =>
      bindButtons(root, {
        back: onBack,
      }),
  );
}

export function showIntro(onGo) {
  showPanel(
    () => `<h2>${t("introTitle")}</h2>${para("intro1", "story")}${para("intro2", "story")}${para("intro3", "story")}
    <div class="btns"><button class="go" id="go">${t("introBtn")}</button></div>`,
    (root) =>
      bindButtons(root, {
        go: onGo,
      }),
  );
}

export function showLevelStory(idx, onGo) {
  const { def: lvl, world, local } = levelAt(idx);
  showPanel(
    () => `<div class="sub">${t(world.name)} · ${
      lvl.boss
        ? t("bossLevel")
        : t("levelN", {
            n: local + 1,
          })
    }</div>
    <h2>${t(lvl.name)}</h2>${para(lvl.story, "story")}
    <div class="btns"><button class="alt" id="back">${t("back")}</button><button class="go" id="go">${t("storyBtn")}</button></div>`,
    (root) =>
      bindButtons(root, {
        go: onGo,
        back: () => toCamp(),
      }),
  );
}

/** Botón de casa (arriba a la derecha y en la pausa): pide confirmación y vuelve al menú principal. */
export function askGoHome() {
  if (G.mode === "play") {
    togglePause();
  }
  if (G.mode !== "pause") {
    return;
  }
  showConfirm(
    t("homeConfirm"),
    t("mainMenu"),
    () => {
      if (G.mode === "pause") {
        quitToMenu();
      }
    },
    showPause,
  );
}

export function showPause() {
  if (G.run === "practice") {
    showPracticeMenu();
    return;
  }
  const endless = G.run === "endless";
  showPanel(
    () => `<h2>${t("paused")}</h2>${
      endless
        ? `<p>♾ ${t("endlessPauseInfo", { n: Math.max(0, wavesDone()), best: P.endlessBest })}</p>`
        : IS_TOUCH
          ? ""
          : para("pauseHint")
    }
    <div class="btns col">
      <button class="go" id="resume">${t("resume")}</button>
      <button class="alt" id="ctl">${t("controls")}</button>
      <button class="alt" id="quit">${t(endless ? "endlessQuit" : "abandon")}</button>
      <button class="alt" id="home">⌂ ${t("mainMenu")}</button>
    </div>${langButtons()}`,
    (root) =>
      bindButtons(root, {
        resume: togglePause,
        ctl: () => showControls(showPause),
        home: askGoHome,
        quit: () =>
          showConfirm(
            t(endless ? "endlessQuitConfirm" : "abandonConfirm"),
            t(endless ? "endlessQuit" : "abandon"),
            () => {
              if (G.mode === "pause") {
                abandonLevel();
              }
            },
            showPause,
          ),
      }),
  );
}

export function showDeath(onGo) {
  showPanel(
    () => `<h2>${t("deadTitle")}</h2>${para("deadText")}
    <div class="btns"><button class="go" id="go">${t("toCamp")}</button></div>`,
    (root) =>
      bindButtons(root, {
        go: onGo,
      }),
  );
}

// wi: mundo superado (0, 1, 2). Tras el último se muestra el final del juego
export function showWorldDone(wi, onGo) {
  const sfx = wi ? String(wi + 1) : "";
  const last = wi === WORLDS.length - 1;
  showPanel(
    () =>
      `<h1>${t("worldDoneTitle" + sfx)}</h1>${para("worldDoneText" + sfx, "story")}${para(
        last ? "gameDoneNote" : "worldDoneNext",
      )}
    <div class="btns"><button class="go" id="go">${t("toCamp")}</button></div>`,
    (root) =>
      bindButtons(root, {
        go: onGo,
      }),
  );
}

/** Menú del campo de práctica (sale al pausar): arma, habilidades y opciones. */
function showPracticeMenu() {
  const onOff = (v) => (v ? "✓ " + t("yes") : t("no"));
  showPanel(
    () => {
      const weapons = WEAPONS.map((w) => {
        const owned = P.weapons.includes(w.id);
        const on = P.weapon === w.id;
        return `<button type="button" class="ch${on ? " on" : ""}" data-pw="${w.id}">${w.icon} ${t(weaponName(w.id))}${
          owned ? "" : ` <small>(${t("trial")})</small>`
        }</button>`;
      }).join("");
      const abil = [0, 1, 2, 3]
        .map((idx) => {
          const opt = (variant) => {
            const def = variant ? ALT_ABILITIES[idx] : ABILITIES[idx];
            const on = P.abilVar[idx] === variant;
            const locked = variant && P.heroLevel < def.unlock;
            return `<button type="button" class="ch${on ? " on" : ""}" data-pv="${idx}:${variant}">${def.icon} ${t(abName(idx, variant))}${
              locked ? ` <small>(${t("trial")})</small>` : ""
            }</button>`;
          };
          return `<div class="prow"><kbd>${idx + 1}</kbd>${opt(0)}${opt(1)}</div>`;
        })
        .join("");
      return `<h2>🎯 ${t("practiceTitle")}</h2><p class="hint">${t("practiceMenuHint")}</p>
      <div class="practice-menu">
        <div class="sect">${t("heroWeapons")}</div><div class="prow wrap">${weapons}</div>
        <div class="sect">${t("heroAbilities")}</div>${abil}
        <div class="sect">${t("practiceOptions")}</div>
        <div class="prow"><span class="lbl">${t("practiceInfMana")}</span><button type="button" class="ch${practice.infMana ? " on" : ""}" data-pt="infMana">${onOff(practice.infMana)}</button></div>
        <div class="prow"><span class="lbl">${t("practiceTakeDmg")}</span><button type="button" class="ch${practice.takeDmg ? " on" : ""}" data-pt="takeDmg">${onOff(practice.takeDmg)}</button></div>
      </div>
      <div class="btns">
        <button class="alt" id="quit">${t("practiceExit")}</button>
        <button class="go" id="resume">${t("resume")}</button>
      </div>`;
    },
    (root) => {
      root.querySelectorAll("[data-pw]").forEach((b) => (b.onclick = () => practiceWeapon(b.dataset.pw)));
      root.querySelectorAll("[data-pv]").forEach((b) => {
        b.onclick = () => {
          const [idx, variant] = b.dataset.pv.split(":").map(Number);
          practiceVariant(idx, variant);
        };
      });
      root.querySelectorAll("[data-pt]").forEach((b) => (b.onclick = () => practiceToggle(b.dataset.pt)));
      bindButtons(root, {
        resume: togglePause,
        quit: () => {
          if (G.mode === "pause") {
            abandonLevel();
          }
        },
      });
    },
    "practice",
  );
}

/** Resultado del modo infinito. */
export function showEndlessResult(res, onGo) {
  showPanel(
    () => `<h2>♾ ${t("endlessOver")}</h2>
    ${res.record && res.waves > 0 ? `<p class="record">🏆 ${t("endlessNewRecord")}</p>` : ""}
    <div class="keys endless-res">
      <span>${t("endlessWaves")}</span><b>${res.waves}</b>
      <span>${t("endlessKills")}</span><b>${res.kills}</b>
      <span>${t("gold")}</span><b>🪙 ${res.gold}</b>
      <span>${t("xp")}</span><b>${res.xp}</b>
      <span>${t("endlessBest")}</span><b>${res.best}</b>
    </div>${para("endlessKeep")}
    <div class="btns"><button class="go" id="go">${t("toCamp")}</button></div>`,
    (root) => bindButtons(root, { go: onGo }),
  );
}
