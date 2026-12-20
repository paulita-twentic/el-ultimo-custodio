/**
 * Progreso persistente del jugador (P): nivel, oro, inventario, rangos de habilidad, niveles superados.
 */
import {
  ABILITIES,
  AB_LABEL,
  ALT_ABILITIES,
  MAX_RANK,
  abDesc,
  abName,
  abilityDef,
} from "../data/abilities.js";
import { INV_SLOTS, ITEMS, itemById, itemName, sellPrice } from "../data/items.js";
import { BEARD_IDS, HAIR_STYLE_IDS, MAGIC, MODEL_IDS, SIZES, WIZARD_HAIR_IDS, WITCH_OPTIONS, defaultLook } from "../data/look.js";
import { DEFAULT_WEAPON, WEAPONS, weaponById } from "../data/weapons.js";
import { GROWTH_PER_LEVEL, MAX_LEVEL, PERCENT_STATS, STAT_LABEL, xpToNext } from "../data/stats.js";

export const STAT_KEYS = ["kills", "bosses", "elites", "goblins", "chests", "deaths", "goldEarned", "flawless", "practiceDmg", "endlessRuns"];

export const freshProgress = () => ({
  heroLevel: 1,
  xp: 0,
  gold: 0,
  sp: 0,
  inv: [],
  ranks: [1, 1, 1, 1],
  unlocked: 0,
  cleared: [],
  worldDone: false,
  look: defaultLook(),
  weapons: [DEFAULT_WEAPON],
  weapon: DEFAULT_WEAPON,
  abilVar: [0, 0, 0, 0],
  // Logros conseguidos, contadores para los logros y récord del modo infinito
  ach: [],
  stats: freshStats(),
  endlessBest: 0,
});

function freshStats() {
  return Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
}

export function addStat(key, amount = 1) {
  P.stats[key] = (P.stats[key] ?? 0) + amount;
}

export let P = freshProgress();

export function setProgress(p) {
  P = p;
}

// Habilidad que ocupa cada tecla según la variante elegida
export const slotDef = (idx, prog = P) => abilityDef(idx, prog.abilVar[idx]);

export const slotName = (idx, prog = P) => abName(idx, prog.abilVar[idx]);

export const slotDesc = (idx, prog = P) => abDesc(idx, prog.abilVar[idx]);

export function abVal(ab, key, rank = P.ranks[ab], variant = P.abilVar[ab]) {
  const table = abilityDef(ab, variant).ranks[key];
  return table ? table[Math.min(MAX_RANK, rank) - 1] : 0;
}

export const altUnlocked = (idx, prog = P) => prog.heroLevel >= ALT_ABILITIES[idx].unlock;

export function setAbilityVariant(idx, variant) {
  if (variant && !altUnlocked(idx)) {
    return false;
  }
  P.abilVar[idx] = variant ? 1 : 0;
  return true;
}

export function computeStats(prog = P) {
  const lv = prog.heroLevel - 1;
  const st = {
    hp: 100 + GROWTH_PER_LEVEL.hp * lv,
    mana: 100 + GROWTH_PER_LEVEL.mana * lv,
    regen: 5 + GROWTH_PER_LEVEL.regen * lv,
    atk: 12 + GROWTH_PER_LEVEL.atk * lv,
    atkCd: 0.6,
    speed: 7.4,
    range: 8,
    abil: 1 + GROWTH_PER_LEVEL.abil * lv,
    cdr: 1,
    ls: 0,
    armor: 0,
    lantern: false,
    orb: false,
    feather: false,
    weaponHit: {},
  };
  const weapon = weaponById(prog.weapon) ?? weaponById(DEFAULT_WEAPON);
  st.weaponHit = weapon.hit;
  for (const id of prog.inv) {
    const item = itemById(id);
    if (!item) {
      continue;
    }
    const mods = item.mods;
    if (mods.hp) {
      st.hp += mods.hp;
    }
    if (mods.mana) {
      st.mana += mods.mana;
    }
    if (mods.regen) {
      st.regen += mods.regen;
    }
    if (mods.atk) {
      st.atk += mods.atk;
    }
    if (mods.atkSpd) {
      st.atkCd /= 1 + mods.atkSpd / 100;
    }
    if (mods.speed) {
      st.speed *= 1 + mods.speed / 100;
    }
    if (mods.abil) {
      st.abil += mods.abil / 100;
    }
    if (mods.cdr) {
      st.cdr *= 1 - mods.cdr / 100;
    }
    if (mods.ls) {
      st.ls += mods.ls / 100;
    }
    if (mods.armor) {
      st.armor = 1 - (1 - st.armor) * (1 - mods.armor / 100);
    }
    if (id === "lantern") {
      st.lantern = true;
    }
    if (id === "orb") {
      st.orb = true;
    }
    if (id === "feather") {
      st.feather = true;
    }
  }
  // El arma se aplica al final: sus multiplicadores afectan también a lo que dan los objetos
  const wm = weapon.mods;
  if (wm.atkMul) {
    st.atk *= wm.atkMul;
  }
  if (wm.atkSpd) {
    st.atkCd /= 1 + wm.atkSpd / 100;
  }
  if (wm.abil) {
    st.abil += wm.abil / 100;
  }
  return st;
}

export function addXp(amount) {
  let levelsGained = 0;
  for (P.xp += amount; P.heroLevel < MAX_LEVEL && P.xp >= xpToNext(P.heroLevel); ) {
    P.xp -= xpToNext(P.heroLevel);
    P.heroLevel++;
    P.sp++;
    levelsGained++;
  }
  if (P.heroLevel >= MAX_LEVEL) {
    P.xp = 0;
  }
  return levelsGained;
}

export function canBuy(id) {
  const item = itemById(id);
  return P.inv.includes(id)
    ? "owned"
    : P.inv.length >= INV_SLOTS
      ? "full"
      : P.gold < item.price
        ? "gold"
        : "ok";
}

export function buy(id) {
  const res = canBuy(id);
  if (res !== "ok") {
    return res;
  }
  P.gold -= itemById(id).price;
  P.inv.push(id);
  return "ok";
}

export function sell(slot) {
  const id = P.inv[slot];
  if (!id) {
    return false;
  }
  P.gold += sellPrice(itemById(id));
  P.inv.splice(slot, 1);
  return true;
}

export function canBuyWeapon(id) {
  const w = weaponById(id);
  return P.weapons.includes(id) ? "owned" : P.gold < w.price ? "gold" : "ok";
}

export function buyWeapon(id) {
  const res = canBuyWeapon(id);
  if (res !== "ok") {
    return res;
  }
  P.gold -= weaponById(id).price;
  P.weapons.push(id);
  return "ok";
}

export function equipWeapon(id) {
  if (!P.weapons.includes(id)) {
    return false;
  }
  P.weapon = id;
  return true;
}

export function setLook(key, value) {
  const look = sanitizeLook({ ...P.look, [key]: value });
  P.look = look;
  return look;
}

function sanitizeLook(raw) {
  const def = defaultLook();
  const src = raw && typeof raw == "object" ? raw : {};
  const look = { ...def };
  for (const group of Object.keys(WITCH_OPTIONS)) {
    if (WITCH_OPTIONS[group].some((o) => o.id === src[group])) {
      look[group] = src[group];
    }
  }
  if (MODEL_IDS.includes(src.model)) {
    look.model = src.model;
  }
  if (HAIR_STYLE_IDS.includes(src.hairStyle)) {
    look.hairStyle = src.hairStyle;
  }
  if (WIZARD_HAIR_IDS.includes(src.hairStyleM)) {
    look.hairStyleM = src.hairStyleM;
  }
  if (BEARD_IDS.includes(src.beard)) {
    look.beard = src.beard;
  }
  if (typeof src.hat == "boolean") {
    look.hat = src.hat;
  }
  if (typeof src.cape == "boolean") {
    look.cape = src.cape;
  }
  if (SIZES.includes(src.size)) {
    look.size = src.size;
  }
  if (typeof src.magic == "string" && Object.hasOwn(MAGIC, src.magic)) {
    look.magic = src.magic;
  }
  return look;
}

export function upgradeSkill(ab) {
  if (P.sp <= 0 || P.ranks[ab] >= MAX_RANK) {
    return false;
  }
  P.sp--;
  P.ranks[ab]++;
  return true;
}

let snapshot = null;

export function takeSnapshot() {
  snapshot = {
    heroLevel: P.heroLevel,
    xp: P.xp,
    gold: P.gold,
    sp: P.sp,
  };
}

export function restoreSnapshot() {
  if (snapshot) {
    Object.assign(P, snapshot);
  }
}

export function sanitize(raw) {
  if (!raw || typeof raw != "object") {
    return null;
  }
  const src = raw;
  const def = freshProgress();
  const int = (v, fallback, min, max) =>
    typeof v == "number" && isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : fallback;
  const out = {
    heroLevel: int(src.heroLevel, 1, 1, MAX_LEVEL),
    xp: int(src.xp, 0, 0, 1e7),
    gold: int(src.gold, 0, 0, 1e7),
    sp: int(src.sp, 0, 0, 999),
    inv: Array.isArray(src.inv)
      ? [...new Set(src.inv.filter((v) => typeof v == "string" && !!itemById(v)))].slice(
          0,
          INV_SLOTS,
        )
      : [],
    ranks:
      Array.isArray(src.ranks) && src.ranks.length === 4
        ? src.ranks.map((v) => int(v, 1, 1, MAX_RANK))
        : def.ranks,
    unlocked: int(src.unlocked, 0, 0, 99),
    cleared: Array.isArray(src.cleared) ? src.cleared.filter((v) => typeof v == "number") : [],
    worldDone: src.worldDone === true,
    look: sanitizeLook(src.look),
    weapons: Array.isArray(src.weapons)
      ? [
          ...new Set([
            DEFAULT_WEAPON,
            ...src.weapons.filter((v) => typeof v == "string" && !!weaponById(v)),
          ]),
        ]
      : def.weapons,
    weapon: DEFAULT_WEAPON,
    abilVar:
      Array.isArray(src.abilVar) && src.abilVar.length === 4
        ? src.abilVar.map((v) => (v === 1 ? 1 : 0))
        : def.abilVar,
    ach: Array.isArray(src.ach) ? [...new Set(src.ach.filter((v) => typeof v == "string"))] : [],
    stats: Object.fromEntries(
      STAT_KEYS.map((k) => [k, int(src.stats && typeof src.stats == "object" ? src.stats[k] : 0, 0, 0, 1e9)]),
    ),
    endlessBest: int(src.endlessBest, 0, 0, 9999),
  };
  if (typeof src.weapon == "string" && out.weapons.includes(src.weapon)) {
    out.weapon = src.weapon;
  }
  // Una variante solo vale si el nivel del héroe ya la desbloquea
  out.abilVar = out.abilVar.map((v, idx) => (v && altUnlocked(idx, out) ? 1 : 0));
  return out;
}

// Datos que también se exponen desde aquí (los usa window.__game.Progress en las pruebas)

// Datos que también se exponen desde aquí (los usa window.__game.Progress en las pruebas)
export { ABILITIES, AB_LABEL, ALT_ABILITIES, MAX_RANK, abDesc, abName, abilityDef };

export { WEAPONS, weaponById };

export { INV_SLOTS, ITEMS, itemById, itemName, sellPrice };

export { MAX_LEVEL, PERCENT_STATS, STAT_LABEL, xpToNext };
