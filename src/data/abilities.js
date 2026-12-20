/**
 * Las 4 habilidades del héroe (una por tecla): coste de maná y valores por rango.
 * Cada tecla tiene además una habilidad alternativa (ALT_ABILITIES) que se desbloquea con el
 * nivel de héroe indicado en "unlock". Los rangos son de la tecla, no de la variante.
 */
export const MAX_RANK = 5;

export const ABILITIES = [
  {
    icon: "✦",
    mana: 10,
    ranks: {
      dmg: [32, 44, 56, 70, 86],
      cd: [3, 3, 2.6, 2.6, 2.2],
      pierce: [0, 0, 0, 1, 1],
    },
  },
  {
    icon: "☄",
    mana: 25,
    ranks: {
      dmg: [58, 76, 96, 118, 142],
      radius: [3.2, 3.4, 3.6, 3.9, 4.2],
      cd: [7, 7, 6.5, 6, 5.5],
    },
  },
  {
    icon: "➶",
    mana: 15,
    ranks: {
      dist: [7, 7.5, 8, 8.5, 9],
      cd: [6, 5.4, 4.8, 4.2, 3.6],
      invuln: [0.3, 0.45, 0.6, 0.75, 0.9],
    },
  },
  {
    icon: "✺",
    mana: 50,
    ranks: {
      dmg: [120, 155, 195, 240, 290],
      radius: [8.5, 9, 9.5, 10, 10.5],
      cd: [28, 26, 24, 22, 20],
    },
  },
];

export const ALT_ABILITIES = [
  {
    // Lanza de hielo: proyectil más lento que congela al primer enemigo
    icon: "❄",
    mana: 12,
    unlock: 3,
    ranks: {
      dmg: [26, 36, 46, 58, 72],
      cd: [3.5, 3.5, 3, 3, 2.6],
      freeze: [1, 1, 1.2, 1.2, 1.5],
    },
  },
  {
    // Cadena de rayos: golpea al enemigo apuntado y salta a los cercanos
    icon: "ϟ",
    mana: 22,
    unlock: 5,
    ranks: {
      dmg: [40, 52, 66, 82, 100],
      jumps: [3, 4, 4, 5, 6],
      cd: [6, 6, 5.5, 5, 4.5],
    },
  },
  {
    // Escudo arcano: absorbe daño durante unos segundos
    icon: "⛨",
    mana: 20,
    unlock: 7,
    ranks: {
      shield: [40, 55, 70, 90, 110],
      dur: [3, 3, 3.5, 3.5, 4],
      cd: [12, 11, 10, 9, 8],
    },
  },
  {
    // Tormenta de almas: zona que daña cada medio segundo donde apuntas
    icon: "☁",
    mana: 45,
    unlock: 9,
    ranks: {
      dps: [40, 52, 66, 80, 96],
      radius: [3.5, 3.7, 3.9, 4.2, 4.5],
      dur: [4, 4, 4, 4.5, 5],
      cd: [24, 22, 20, 18, 16],
    },
  },
];

export const AB_LABEL = {
  dmg: "ab_dmg",
  cd: "ab_cd",
  radius: "ab_radius",
  dist: "ab_dist",
  invuln: "ab_invuln",
  pierce: "ab_pierce",
  freeze: "ab_freeze",
  jumps: "ab_jumps",
  shield: "ab_shield",
  dur: "ab_dur",
  dps: "ab_dps",
};

export const abilityDef = (idx, variant = 0) => (variant ? ALT_ABILITIES[idx] : ABILITIES[idx]);

export const abName = (idx, variant = 0) => (variant ? "abAlt" : "ab") + idx;

export const abDesc = (idx, variant = 0) => (variant ? "abAlt" : "ab") + idx + "Desc";
