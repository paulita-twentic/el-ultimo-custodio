/**
 * Estadísticas del héroe: nivel máximo, experiencia por nivel y crecimiento por nivel.
 */
// 50 para que el héroe siga creciendo hasta el mundo 10
export const MAX_LEVEL = 50;

export const xpToNext = (lvl) => 40 + 30 * (lvl - 1) + 5 * (lvl - 1) ** 2;

export const STAT_LABEL = {
  hp: "st_hp",
  mana: "st_mana",
  regen: "st_regen",
  atk: "st_atk",
  atkSpd: "st_atkSpd",
  speed: "st_speed",
  abil: "st_abil",
  cdr: "st_cdr",
  ls: "st_ls",
  armor: "st_armor",
};

export const PERCENT_STATS = ["atkSpd", "speed", "abil", "cdr", "ls", "armor"];

export const GROWTH_PER_LEVEL = {
  hp: 10,
  mana: 6,
  regen: 0.3,
  atk: 1.5,
  abil: 0.04,
};
