/**
 * Campamento: pestañas de Expedición, Tienda, Héroe (aspecto, armas y habilidades elegidas)
 * y Habilidades (mejora de rangos).
 */
import { escapeHtml } from "../core/utils.js";
import { ABILITIES, AB_LABEL, ALT_ABILITIES, MAX_RANK, abDesc, abName } from "../data/abilities.js";
import { INV_SLOTS, ITEMS, itemById, itemName, sellPrice } from "../data/items.js";
import { BEARD_IDS, HAIR_STYLE_IDS, MAGIC, MAGIC_IDS, MODEL_IDS, SIZES, WITCH_OPTIONS, WIZARD_HAIR_IDS, optionSwatch } from "../data/look.js";
import { WEAPONS, weaponDesc, weaponName } from "../data/weapons.js";
import { MAX_LEVEL, PERCENT_STATS, STAT_LABEL, xpToNext } from "../data/stats.js";
import { ALL_LEVELS, UPCOMING_WORLDS, WORLDS, levelAt, worldStart } from "../data/worlds.js";
import { beginLevel, toMenu } from "../game/flow.js";
import { applyHeroStats, refreshHeroLook } from "../game/hero.js";
import {
  P,
  abVal,
  altUnlocked,
  buy,
  buyWeapon,
  canBuy,
  canBuyWeapon,
  computeStats,
  equipWeapon,
  sell,
  setAbilityVariant,
  setLook,
  slotDef,
  slotDesc,
  slotName,
  upgradeSkill,
} from "../game/progress.js";
import { saveGame } from "../game/save.js";
import { ACHIEVEMENTS, achDesc, achName } from "../data/achievements.js";
import { achValue, checkAchievements } from "../game/achievements.js";
import { startEndless, startPractice } from "../game/modes.js";
import { t } from "../i18n/index.js";
import { mountHeroPreview } from "./heroPreview.js";
import { bindButtons, showPanel } from "./overlay.js";

let campTabName = "map";

let selectedSlot = -1;

let campMessage = null;

export function showCamp(msg, tab = "map") {
  campMessage = msg;
  selectedSlot = -1;
  campTabName = tab;
  renderCamp(false);
  if (tab === "map") {
    scrollToCurrentWorld();
  }
}

// Con muchos mundos, el mapa se abre mostrando el mundo del siguiente nivel
function scrollToCurrentWorld() {
  const body = document.querySelector("#panel .camp-body");
  const card = body?.querySelector(".world.current");
  if (body && card && card !== body.querySelector(".world")) {
    body.scrollTop += card.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
  }
}

export function campTab(tab) {
  campTabName = tab;
  selectedSlot = -1;
  renderCamp(false);
  if (tab === "map") {
    scrollToCurrentWorld();
  }
}

const levelName = (idx) => t(levelAt(idx).def.name);

export function nextIdx() {
  for (let idx = 0; idx <= P.unlocked; idx++) {
    if (!P.cleared.includes(idx)) {
      return idx;
    }
  }
  return P.unlocked;
}

function renderCamp(keepScroll) {
  // Comprar, mejorar o cambiar de arma puede completar algún logro
  if (checkAchievements().length) {
    saveGame();
  }
  showPanel(campHtml, bindCamp, "camp", keepScroll);
}

function campHtml() {
  const xpPct = P.heroLevel >= MAX_LEVEL ? 100 : (P.xp / xpToNext(P.heroLevel)) * 100;
  const tabBtn = (id, label, badge = 0) =>
    `<button type="button" data-tab="${id}" class="${campTabName === id ? "on" : ""}">${label}${badge ? `<span class="dot">${badge}</span>` : ""}</button>`;
  const next = nextIdx();
  const nextDone = P.cleared.includes(next);
  let msg = "";
  if (campMessage?.kind === "done") {
    msg = campMessage.gold
      ? t("levelDoneMsg", {
          g: campMessage.gold,
        })
      : t("levelDoneMsgNoBonus");
  } else if (campMessage?.kind === "dead") {
    msg = t("deathMsg");
  }
  return `<div class="camp-head">
      <h2>⛺ ${t("campTitle")}</h2>
      <div class="tabs">${tabBtn("map", t("tabMap"))}${tabBtn("shop", t("tabShop"))}${tabBtn("hero", t("tabHero"))}${tabBtn("skills", t("tabSkills"), P.sp)}${tabBtn("ach", "🏆 " + t("tabAch"))}</div>
      <div class="camp-stats">
        <span class="lvbox"><b>${t("hudLevel", {
          n: P.heroLevel,
        })}</b><span class="bar xp" title="${t("xp")} ${P.xp} / ${xpToNext(P.heroLevel)}"><i style="width:${xpPct}%"></i></span></span>
        <span class="g" title="${t("gold")}">🪙 <b id="campGold">${P.gold}</b></span>
        <span class="sp" title="${t("skillPoints")}">★ <b>${P.sp}</b></span>
        <button type="button" class="iconbtn" id="home" title="${t("mainMenu")}" aria-label="${t("mainMenu")}">⌂</button>
      </div>
    </div>
    <div class="camp-body">${
      campTabName === "map"
        ? mapTabHtml()
        : campTabName === "shop"
          ? shopTabHtml()
          : campTabName === "hero"
            ? heroTabHtml()
            : campTabName === "ach"
              ? achTabHtml()
              : skillsTabHtml()
    }</div>
    <div class="camp-foot"><span class="msg">${msg}</span>
      <button type="button" class="alt endless-btn" id="endless2" title="${t("endlessTitle")}">♾ ${t("endlessTitle")}<small>${t("endlessRecord")}: ${P.endlessBest}</small></button>
      <button type="button" class="go" id="next">${
        nextDone
          ? t("replay") + ": " + levelName(next)
          : t("nextLevel", {
              name: levelName(next),
            })
      } ▶</button></div>`;
}

function bindCamp(root) {
  root
    .querySelectorAll("[data-tab]")
    .forEach((btn) => (btn.onclick = () => campTab(btn.dataset.tab)));
  root
    .querySelectorAll("[data-lvl]")
    .forEach((btn) => (btn.onclick = () => beginLevel(+btn.dataset.lvl)));
  root.querySelectorAll("[data-buy]").forEach(
    (btn) =>
      (btn.onclick = () => {
        if (buy(btn.dataset.buy) === "ok") {
          saveGame();
          renderCamp(true);
        }
      }),
  );
  root.querySelectorAll("[data-slot]").forEach(
    (btn) =>
      (btn.onclick = () => {
        const slot = +btn.dataset.slot;
        selectedSlot = selectedSlot === slot || !P.inv[slot] ? -1 : slot;
        renderCamp(true);
      }),
  );
  root.querySelectorAll("[data-up]").forEach(
    (btn) =>
      (btn.onclick = () => {
        if (upgradeSkill(+btn.dataset.up)) {
          saveGame();
          renderCamp(true);
        }
      }),
  );
  // Pestaña Héroe y armas de la tienda
  const heroChanged = () => {
    saveGame();
    refreshHeroLook();
    applyHeroStats(false);
    renderCamp(true);
  };
  root.querySelectorAll("[data-look]").forEach(
    (btn) =>
      (btn.onclick = () => {
        const key = btn.dataset.look;
        const raw = btn.dataset.val;
        setLook(key, key === "hat" || key === "cape" ? raw === "1" : key === "size" ? +raw : raw);
        heroChanged();
      }),
  );
  root.querySelectorAll("[data-wbuy]").forEach(
    (btn) =>
      (btn.onclick = () => {
        const id = btn.dataset.wbuy;
        if (buyWeapon(id) === "ok") {
          equipWeapon(id);
          heroChanged();
        }
      }),
  );
  root.querySelectorAll("[data-wequip]").forEach(
    (btn) =>
      (btn.onclick = () => {
        if (equipWeapon(btn.dataset.wequip)) {
          heroChanged();
        }
      }),
  );
  root.querySelectorAll("[data-var]").forEach(
    (btn) =>
      (btn.onclick = () => {
        const [idx, variant] = btn.dataset.var.split(":").map(Number);
        if (setAbilityVariant(idx, variant)) {
          heroChanged();
        }
      }),
  );
  if (campTabName === "hero") {
    mountHeroPreview(root.querySelector("#heroPreview"), P.look, P.weapon);
  }
  bindButtons(root, {
    endless: () => startEndless(),
    endless2: () => startEndless(),
    practice: () => startPractice(),
    next: () => beginLevel(nextIdx()),
    home: () => toMenu(),
    sell: () => {
      if (sell(selectedSlot)) {
        selectedSlot = -1;
        saveGame();
        renderCamp(true);
      }
    },
  });
}

function mapTabHtml() {
  const next = nextIdx();
  const levelBtn = ({ def: lv, local }, idx) => {
    const done = P.cleared.includes(idx);
    const locked = idx > P.unlocked;
    const status = locked
      ? "🔒 " + t("locked")
      : done
        ? "✓ " + t("done")
        : idx === next
          ? "▶ " + t("play")
          : "";
    return `<button type="button" class="lvl${idx === next ? " next" : ""}${lv.boss ? " boss" : ""}" data-lvl="${idx}" ${locked ? "disabled" : ""}>
      <span class="n">${
        lv.boss
          ? "☠ " + t("bossLevel")
          : t("levelN", {
              n: local + 1,
            })
      }</span><span class="nm">${t(lv.name)}</span><span class="st">${status}</span></button>`;
  };
  // Cada mundo se abre al vencer al jefe del anterior; los bloqueados solo muestran el título
  const worldsHtml = WORLDS.map((world, wi) => {
    const start = worldStart(wi);
    const head = (lock, note) =>
      `<h3>${lock ? "🔒 " : ""}${t(world.name)}<small>${t("worldN", {
        n: wi + 1,
      })}${note ? " · " + note : ""}</small></h3>`;
    if (start > P.unlocked) {
      return `<div class="world lockd">${head(true, t("worldLockedNote", { n: wi }))}</div>`;
    }
    const lvls = ALL_LEVELS.map((entry, idx) => (entry.wi === wi ? levelBtn(entry, idx) : "")).join("");
    const current = levelAt(next).wi === wi ? " current" : "";
    return `<div class="world${current}">${head(false)}<div class="lvls">${lvls}</div></div>`;
  });
  const upcoming = UPCOMING_WORLDS.map(
    (name, idx) =>
      `<div class="world lockd"><h3>🔒 ${t(name)}<small>${t("worldN", {
        n: WORLDS.length + idx + 1,
      })} · ${t("comingSoon")}</small></h3></div>`,
  );
  const endless = `<div class="endless-card"><span class="ic">♾</span>
    <span class="tx"><b>${t("endlessTitle")}</b><span>${t("endlessDesc")}</span></span>
    <span class="rec">${t("endlessRecord")}<b>${P.endlessBest}</b></span>
    <button type="button" class="go" id="endless">${t("endlessPlay")} ▶</button></div>`;
  return endless + [...worldsHtml, ...upcoming].join("");
}

function achTabHtml() {
  const done = ACHIEVEMENTS.filter((a) => P.ach.includes(a.id)).length;
  const fmt = (n) => (n >= 10000 ? Math.floor(n / 1000) + "k" : String(n));
  const cards = ACHIEVEMENTS.map((a) => {
    const got = P.ach.includes(a.id);
    const val = got ? a.goal : achValue(a);
    const pct = (val / a.goal) * 100;
    const prog =
      a.goal > 1
        ? `<span class="ap"><i style="width:${pct}%"></i></span><small>${fmt(val)} / ${fmt(a.goal)}</small>`
        : "";
    return `<div class="ach${got ? " got" : ""}"><span class="ic">${a.icon}</span>
      <span class="tx"><b>${t(achName(a.id))}</b><span>${t(achDesc(a.id))}</span>${prog}</span>
      <span class="rw">${got ? "✓" : "🪙 " + a.gold}</span></div>`;
  }).join("");
  const s = P.stats;
  const recs = [
    ["recKills", s.kills],
    ["recBosses", s.bosses],
    ["recGold", s.goldEarned],
    ["recEndless", P.endlessBest],
    ["recDeaths", s.deaths],
  ]
    .map(([k, v]) => `<span>${t(k)}</span><b>${v}</b>`)
    .join("");
  return `<div class="ach-head"><div><div class="sect">🏆 ${t("tabAch")} · ${done} / ${ACHIEVEMENTS.length}</div>
    <span class="ap big"><i style="width:${(done / ACHIEVEMENTS.length) * 100}%"></i></span>
    <p class="hint">${t("achHint")}</p></div>
    <div class="recs">${recs}</div></div>
    <div class="achs">${cards}</div>`;
}

function itemDescription(item) {
  return item.special
    ? t(item.special)
    : Object.entries(item.mods)
        .map(
          ([stat, val]) =>
            `+${val}${PERCENT_STATS.includes(stat) ? "%" : ""} ${t(STAT_LABEL[stat])}`,
        )
        .join(" · ");
}

function statListHtml() {
  const st = computeStats();
  const pct = (v) => Math.round(v * 100) + "%";
  return [
    ["hp", String(Math.round(st.hp))],
    ["mana", String(Math.round(st.mana))],
    ["regen", st.regen.toFixed(1) + "/s"],
    ["atk", String(Math.round(st.atk * 10) / 10)],
    ["atkSpd", (1 / st.atkCd).toFixed(2) + "/s"],
    ["speed", st.speed.toFixed(1)],
    ["abil", pct(st.abil)],
    ["cdr", pct(1 - st.cdr)],
    ["ls", pct(st.ls)],
    ["armor", pct(st.armor)],
  ]
    .map(([stat, val]) => `<span>${t(STAT_LABEL[stat])}</span><b>${val}</b>`)
    .join("");
}

function shopTabHtml() {
  const slots = Array.from(
    {
      length: INV_SLOTS,
    },
    (_, idx) => {
      const item = itemById(P.inv[idx] ?? "");
      return item
        ? `<div class="islot full${selectedSlot === idx ? " sel" : ""}" data-slot="${idx}" title="${escapeHtml(t(itemName(item.id)))}">${item.icon}</div>`
        : `<div class="islot" data-slot="${idx}"><span class="e">${t("empty")}</span></div>`;
    },
  ).join("");
  const selItem = selectedSlot >= 0 ? itemById(P.inv[selectedSlot]) : void 0;
  const sellBox = selItem
    ? `<button type="button" id="sell">${selItem.icon} ${t(itemName(selItem.id))} · ${t("sell", {
        p: sellPrice(selItem),
      })}</button>`
    : `<p class="hint">${t("sellHint")}</p>`;
  const shopItems = ITEMS.map((item) => {
    const status = canBuy(item.id);
    const owned = status === "owned";
    const label = t(
      status === "owned"
        ? "owned"
        : status === "full"
          ? "invFull"
          : status === "gold"
            ? "notEnough"
            : "buy",
    );
    return `<div class="item${owned ? " own" : ""}"><span class="ic">${item.icon}</span>
      <span class="tx"><b>${t(itemName(item.id))}</b><span>${itemDescription(item)}</span></span>
      <button type="button" data-buy="${item.id}" ${status !== "ok" ? "disabled" : ""}>🪙 ${item.price}<small>${label}</small></button></div>`;
  }).join("");
  return `<div class="shop">
    <div><div class="sect">${t("inventory")} (${P.inv.length}/${INV_SLOTS})</div><div class="inv">${slots}</div><div class="sellbox">${sellBox}</div>
      <div class="sect">${t("stats")}</div><div class="statlist">${statListHtml()}</div></div>
    <div><div class="sect">${t("heroWeapons")}</div><p class="hint">${t("weaponShopHint")}</p><div class="items">${weaponCardsHtml()}</div>
      <div class="sect" style="margin-top:14px">${t("tabShop")}</div><p class="hint">${t("shopHint")}</p><div class="items">${shopItems}</div></div>
  </div>`;
}

function formatAbilityValue(ab, key, rank, power, cdr, variant = P.abilVar[ab]) {
  const val = abVal(ab, key, rank, variant);
  return key === "dmg" || key === "dps" || key === "shield"
    ? String(Math.round(val * power))
    : key === "cd"
      ? (val * cdr).toFixed(1) + " s"
      : key === "invuln" || key === "freeze" || key === "dur"
        ? Number(val.toFixed(2)) + " s"
        : key === "pierce"
          ? t(val ? "yes" : "no")
          : String(val);
}

const hex = (c) => "#" + c.toString(16).padStart(6, "0");

// Fila de colores de una zona de la maga (la opción "orig" se muestra con el color del modelo)
function swatchRow(group) {
  const btns = WITCH_OPTIONS[group]
    .map((opt) => {
      const color = hex(optionSwatch(group, opt, P.look.model));
      const on = P.look[group] === opt.id;
      return `<button type="button" class="sw${on ? " on" : ""}" data-look="${group}" data-val="${opt.id}" style="background:${color}" aria-label="${t("look_" + group)} ${opt.id}" aria-pressed="${on}"></button>`;
    })
    .join("");
  return `<div class="look-row"><span class="lbl">${t("look_" + group)}</span><span class="opts">${btns}</span></div>`;
}

function choiceRow(key, choices) {
  const btns = choices
    .map(
      ([val, label]) =>
        `<button type="button" class="ch${String(P.look[key]) === String(val) || (typeof P.look[key] == "boolean" && P.look[key] === (val === "1")) ? " on" : ""}" data-look="${key}" data-val="${val}">${label}</button>`,
    )
    .join("");
  return `<div class="look-row"><span class="lbl">${t("look_" + key)}</span><span class="opts">${btns}</span></div>`;
}

function magicRow() {
  const btns = MAGIC_IDS.map((id) => {
    const on = P.look.magic === id;
    return `<button type="button" class="sw magic${on ? " on" : ""}" data-look="magic" data-val="${id}" title="${t("magic_" + id)}" style="background:radial-gradient(circle,${hex(MAGIC[id].small)} 0 30%,${hex(MAGIC[id].bigGlow)} 75%)" aria-pressed="${on}"></button>`;
  }).join("");
  return `<div class="look-row"><span class="lbl">${t("look_magic")}</span><span class="opts">${btns}<span class="cur">${t("magic_" + P.look.magic)}</span></span></div>`;
}

function weaponCardsHtml() {
  return WEAPONS.map((w) => {
    const owned = P.weapons.includes(w.id);
    const equipped = P.weapon === w.id;
    let btn;
    if (equipped) {
      btn = `<button type="button" disabled>✓<small>${t("equipped")}</small></button>`;
    } else if (owned) {
      btn = `<button type="button" data-wequip="${w.id}">${t("equip")}</button>`;
    } else {
      const status = canBuyWeapon(w.id);
      btn = `<button type="button" data-wbuy="${w.id}" ${status !== "ok" ? "disabled" : ""}>🪙 ${w.price}<small>${t(status === "gold" ? "notEnough" : "buy")}</small></button>`;
    }
    return `<div class="item weapon${equipped ? " eq" : ""}"><span class="ic">${w.icon}</span>
      <span class="tx"><b>${t(weaponName(w.id))}</b><span>${t(weaponDesc(w.id))}</span></span>${btn}</div>`;
  }).join("");
}

function abilityChoiceHtml(idx) {
  const opt = (variant) => {
    const def = variant ? ALT_ABILITIES[idx] : ABILITIES[idx];
    const locked = variant && !altUnlocked(idx);
    const on = P.abilVar[idx] === variant;
    return `<button type="button" class="abopt${on ? " on" : ""}" data-var="${idx}:${variant}" ${locked ? "disabled" : ""}>
      <span class="ic">${def.icon}</span><span class="tx"><b>${t(abName(idx, variant))}</b><span>${
        locked ? "🔒 " + t("unlockAt", { n: def.unlock }) : t(abDesc(idx, variant))
      }</span></span></button>`;
  };
  return `<div class="abchoice"><kbd>${idx + 1}</kbd>${opt(0)}${opt(1)}</div>`;
}

function heroTabHtml() {
  const sizeLabels = ["sizeS", "sizeM", "sizeL"];
  return `<div class="hero">
    <div class="hero-view"><div id="heroPreview" class="hero-prev" style="--mg:${hex((MAGIC[P.look.magic] ?? MAGIC.arcane).bigGlow)}"></div><p class="hint">${t("heroDrag")}</p></div>
    <div class="hero-opts">
      <div class="sect">${t("heroLook")}</div><p class="hint">${t("heroLookHint")}</p>
      ${choiceRow("model", MODEL_IDS.map((id) => [id, t("model_" + id)]))}
      ${
        P.look.model === "wizard"
          ? choiceRow("hairStyleM", WIZARD_HAIR_IDS.map((id) => [id, t("hairM_" + id)])) +
            choiceRow("beard", BEARD_IDS.map((id) => [id, t("beard_" + id)]))
          : choiceRow("hairStyle", HAIR_STYLE_IDS.map((id) => [id, t("hair_" + id)]))
      }
      ${["robe", "hair", "skin", "eyes", "hatColor", "trim", "leather"].map(swatchRow).join("")}
      ${choiceRow("size", SIZES.map((v, k) => [String(v), t(sizeLabels[k])]))}
      ${magicRow()}
      <div class="practice-cta"><span class="ic">🎯</span><span class="tx"><b>${t("practiceTitle")}</b><span>${t("practiceDesc")}</span></span>
        <button type="button" class="go" id="practice">${t("practiceGo")}</button></div>
      <div class="sect">${t("heroWeapons")}</div><p class="hint">${t("heroWeaponsHint")}</p>
      <div class="items">${weaponCardsHtml()}</div>
      <div class="sect">${t("heroAbilities")}</div><p class="hint">${t("heroAbilitiesHint")}</p>
      <div class="abchoices">${[0, 1, 2, 3].map(abilityChoiceHtml).join("")}</div>
    </div>
  </div>`;
}

function skillsTabHtml() {
  const st = computeStats();
  const cards = ABILITIES.map((_, idx) => {
    const ab = slotDef(idx);
    const rank = P.ranks[idx];
    const maxed = rank >= MAX_RANK;
    const rows =
      Object.keys(ab.ranks)
        .map((key) => {
          const cur = formatAbilityValue(idx, key, rank, st.abil, st.cdr);
          const nextVal = maxed ? "" : formatAbilityValue(idx, key, rank + 1, st.abil, st.cdr);
          return `<tr><td>${t(AB_LABEL[key])}</td><td>${cur}</td><td class="up">${nextVal && nextVal !== cur ? "→ " + nextVal : ""}</td></tr>`;
        })
        .join("") + `<tr><td>${t("ab_mana")}</td><td>${ab.mana}</td><td></td></tr>`;
    const btnLabel = maxed ? t("maxRank") : P.sp > 0 ? `${t("upgrade")} (1 ★)` : t("noPoints");
    return `<div class="skill"><div class="hd"><span class="ic">${ab.icon}<kbd>${idx + 1}</kbd></span>
        <span><b>${t(slotName(idx))}</b><span class="rk">${t("rank", {
          r: rank,
          m: MAX_RANK,
        })}</span>
        <span class="pp">${Array.from(
          {
            length: MAX_RANK,
          },
          (_, k) => `<i class="${k < rank ? "on" : ""}"></i>`,
        ).join("")}</span></span></div>
      <p>${t(slotDesc(idx))}</p><table>${rows}</table>
      <button type="button" data-up="${idx}" ${maxed || P.sp <= 0 ? "disabled" : ""}>${btnLabel}</button></div>`;
  }).join("");
  return `<p class="hint">★ ${t("skillPoints")}: <b style="color:#9fe0ff">${P.sp}</b> · ${t("pointsHint")}</p><div class="skills">${cards}</div>`;
}
