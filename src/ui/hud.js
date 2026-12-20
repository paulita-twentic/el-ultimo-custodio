/**
 * HUD de partida: barras de vida/maná/experiencia, habilidades y modo actual de la página.
 */
import { $ } from "../core/utils.js";
import { MAX_RANK } from "../data/abilities.js";
import { MAX_LEVEL, xpToNext } from "../data/stats.js";
import { levelAt } from "../data/worlds.js";
import { enemies } from "../game/enemies.js";
import { P, slotDef, slotDesc, slotName } from "../game/progress.js";
import { G, cooldownMax, cooldowns, hero } from "../game/state.js";
import { t } from "../i18n/index.js";
import { practice, practiceDps } from "../game/modes.js";

export function setMode(mode) {
  G.mode = mode;
  document.body.dataset.mode = mode;
  document.body.dataset.run = G.run;
}

export function buildAbilityBar() {
  $("abil").innerHTML = [0, 1, 2, 3]
    .map((idx) => [slotDef(idx), idx])
    .map(
      ([ab, idx]) =>
        `<div class="slot" id="s${idx}" title="${t(slotName(idx))}: ${t(slotDesc(idx))}"><span class="pips"></span><span class="ic">${ab.icon}</span><span class="key">${idx + 1}</span><span class="cost">${ab.mana}</span><div class="cd"></div><span class="cdt"></span></div>`,
    )
    .join("");
}

let lastRanksKey = "";

export function updateHud() {
  if (G.mode !== "play" && G.mode !== "pause" && G.mode !== "dead") {
    return;
  }
  $("hpF").style.width = (hero.hp / hero.maxHp) * 100 + "%";
  $("hpT").textContent = Math.ceil(hero.hp) + " / " + Math.round(hero.maxHp);
  $("mpF").style.width = (hero.mana / hero.maxMana) * 100 + "%";
  $("mpT").textContent = Math.floor(hero.mana) + " / " + Math.round(hero.maxMana);
  $("lvT").textContent = t("hudLevel", {
    n: P.heroLevel,
  });
  $("xpF").style.width =
    (P.heroLevel >= MAX_LEVEL ? 100 : (P.xp / xpToNext(P.heroLevel)) * 100) + "%";
  $("goldN").textContent = String(P.gold);
  if (G.run === "practice") {
    $("lvlName").textContent = "🎯 " + t("practiceTitle");
    $("info").textContent = t("practiceInfo", { dps: practiceDps(), total: Math.round(practice.total) });
  } else if (G.run === "endless") {
    $("lvlName").textContent = "♾ " + t("waveN", { n: Math.max(1, G.wave) });
    $("info").textContent = G.waveActive
      ? t("enemiesLeft", { n: enemies.length + G.queue.length })
      : t("waveNext");
  } else {
    $("lvlName").textContent = t(levelAt(G.levelIdx).def.name);
    $("info").textContent = G.cleared
      ? t("enterPortal")
      : t("enemiesLeft", {
          n: enemies.length + G.queue.length,
        });
  }
  const ranksKey = P.ranks.join();
  for (let idx = 0; idx < 4; idx++) {
    const slot = $("s" + idx);
    const cd = cooldowns[idx];
    const cdPct = cd > 0 ? (cd / cooldownMax[idx]) * 100 : 0;
    slot.querySelector(".cd").style.height = cdPct + "%";
    // En móvil la recarga se dibuja como un barrido circular (ver moba.css)
    slot.style.setProperty("--cdp", cdPct + "%");
    slot.classList.toggle("oncd", cd > 0);
    slot.querySelector(".cdt").textContent =
      cd > 0 ? (cd < 1 ? cd.toFixed(1) : String(Math.ceil(cd))) : "";
    slot.classList.toggle("nomana", hero.mana < slotDef(idx).mana);
    if (ranksKey !== lastRanksKey) {
      slot.querySelector(".pips").innerHTML = Array.from(
        {
          length: MAX_RANK,
        },
        (_, k) => `<i class="${k < P.ranks[idx] ? "on" : ""}"></i>`,
      ).join("");
    }
  }
  lastRanksKey = ranksKey;
}

export function invalidateHud() {
  lastRanksKey = "";
}
