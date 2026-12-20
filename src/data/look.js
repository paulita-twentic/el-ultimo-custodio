/**
 * Aspecto del mago: opciones de color, sombrero, capa, estatura y color de la magia.
 *
 * Los colores se aplican repintando casillas de la textura del modelo (mage.glb). La textura
 * es una rejilla de 8 × 4 casillas de degradado; cada grupo indica qué casillas pinta y cuál
 * sirve de referencia de brillo, para que las zonas oscuras sigan siendo más oscuras.
 * Un valor null en una paleta significa "colores originales del modelo".
 */
export const TEX_GRID = { cols: 8, rows: 4 };

export const LOOK_GROUPS = {
  robe: { cells: [[0, 1], [1, 1], [7, 1]], ref: [0, 1] },
  trim: { cells: [[2, 1], [2, 2]], ref: [2, 1] },
  skin: { cells: [[0, 0], [7, 2]], ref: [0, 0] },
  hair: { cells: [[1, 0], [2, 0]], ref: [1, 0] },
};

// Cada opción: id (para el guardado y los textos look_<id>) y color (null = original)
export const LOOK_OPTIONS = {
  robe: [
    { id: "violet", color: null },
    { id: "night", color: 0x2c4a94 },
    { id: "crimson", color: 0x8e1d2e },
    { id: "emerald", color: 0x1d7450 },
    { id: "ash", color: 0x5d636d },
    { id: "gold", color: 0xa8822a },
    { id: "white", color: 0xd9d9d2 },
    { id: "black", color: 0x26262c },
  ],
  trim: [
    { id: "magenta", color: null },
    { id: "gold", color: 0xd8a634 },
    { id: "silver", color: 0xb8c2cc },
    { id: "teal", color: 0x1f9c9a },
    { id: "crimson", color: 0xb0222e },
    { id: "black", color: 0x2a2a30 },
  ],
  skin: [
    { id: "s1", color: null },
    { id: "s2", color: 0xffdcc4 },
    { id: "s3", color: 0xd99a6c },
    { id: "s4", color: 0xa86a42 },
    { id: "s5", color: 0x6e4129 },
    { id: "s6", color: 0x9fb8a8 },
  ],
  hair: [
    { id: "dark", color: null },
    { id: "brown", color: 0x5a3820 },
    { id: "red", color: 0x9c3a18 },
    { id: "blond", color: 0xd8b060 },
    { id: "grey", color: 0x8f8f94 },
    { id: "white", color: 0xe8e8ea },
  ],
};

export const SIZES = [0.9, 1, 1.1];

// El héroe es siempre la maga (maga.glb). El mago clásico (mage.glb) solo aporta su bastón.
export const MODEL_IDS = ["witch", "wizard"];

/**
 * Zonas de la textura de la maga: el número de cada píxel en assets/models/maga_regions.png
 * (guardado multiplicado por 30). Cada zona se repinta con el color elegido en su grupo.
 */
export const WITCH_REGIONS = { robe: 0, hair: 1, skin: 2, hatColor: 3, leather: 4, trim: 5, eyes: 6 };

// Opciones de la maga por grupo; la primera ("orig") deja el color del modelo, que es swatch
export const WITCH_OPTIONS = {
  robe: [
    { id: "orig", color: null, swatch: 0x1f8590 },
    { id: "crimson", color: 0x8e1d2e },
    { id: "emerald", color: 0x1d7450 },
    { id: "night", color: 0x2c4a94 },
    { id: "violet", color: 0x5a2d82 },
    { id: "rose", color: 0xb04a6e },
    { id: "gold", color: 0xa8822a },
    { id: "ash", color: 0x5d636d },
    { id: "white", color: 0xd9d9d2 },
    { id: "black", color: 0x26262c },
  ],
  hair: [
    { id: "orig", color: null, swatch: 0xc8541c },
    { id: "black", color: 0x241e20 },
    { id: "brown", color: 0x5e3a22 },
    { id: "auburn", color: 0x8a2a1c },
    { id: "blond", color: 0xc8984a },
    { id: "silver", color: 0x9a9aa6 },
    { id: "pink", color: 0xc8608a },
    { id: "blue", color: 0x3458b4 },
    { id: "green", color: 0x2e7f48 },
  ],
  hatColor: [
    { id: "orig", color: null, swatch: 0x4a3f44 },
    { id: "black", color: 0x1f1d22 },
    { id: "crimson", color: 0x7a1a26 },
    { id: "navy", color: 0x1f2f66 },
    { id: "green", color: 0x24503a },
    { id: "purple", color: 0x4a2468 },
    { id: "white", color: 0xd8d4cc },
  ],
  trim: [
    { id: "orig", color: null, swatch: 0xd09a38 },
    { id: "silver", color: 0xb8c2cc },
    { id: "copper", color: 0xb86a3a },
    { id: "teal", color: 0x1f9c9a },
    { id: "crimson", color: 0xb0222e },
    { id: "black", color: 0x2a2a30 },
  ],
  leather: [
    { id: "orig", color: null, swatch: 0x7a4a2a },
    { id: "black", color: 0x262224 },
    { id: "tan", color: 0xb08458 },
    { id: "red", color: 0x7a2424 },
    { id: "green", color: 0x3a4a2a },
    { id: "white", color: 0xd0ccc4 },
  ],
  skin: [
    { id: "orig", color: null, swatch: 0xf3d2c0 },
    { id: "s2", color: 0xe8b896 },
    { id: "s3", color: 0xc68a5e },
    { id: "s4", color: 0x9a6440 },
    { id: "s5", color: 0x6a4028 },
    { id: "s6", color: 0x9fb8a8 },
  ],
  eyes: [
    { id: "orig", color: null, swatch: 0x2aa0a0 },
    { id: "blue", color: 0x3a7ad8 },
    { id: "green", color: 0x3aa04a },
    { id: "amber", color: 0xd89a2a },
    { id: "violet", color: 0x8a4ad8 },
    { id: "red", color: 0xc03030 },
  ],
};

/**
 * Color con el que se muestra la opción "orig" de cada zona en el mago (en la maga se usa
 * el swatch de la propia opción). El mago lleva túnica roja, sombrero marrón y barba.
 */
export const WIZARD_SWATCH = {
  robe: 0x8a1c22,
  hair: 0x3e2618,
  hatColor: 0x5e4024,
  trim: 0xc89a3a,
  leather: 0x4a3020,
  skin: 0xe2b49a,
  eyes: 0x60402a,
};

/** Zona de la barba en mago_regions.png (sigue el color del pelo). */
export const WIZARD_BEARD_REGION = 8;

/** Muestra de una opción de color según el modelo (witch o wizard). */
export const optionSwatch = (group, opt, model) =>
  opt.color ?? (model === "wizard" ? WIZARD_SWATCH[group] : null) ?? opt.swatch;

export const witchOption = (group, id) =>
  WITCH_OPTIONS[group].find((o) => o.id === id) ?? WITCH_OPTIONS[group][0];

// Peinados de la maga (game/witchHair.js); "long" es el pelo del modelo, con flequillo
export const HAIR_STYLE_IDS = ["long", "medium", "bob", "pixie", "curly", "ponytail", "bun", "braids"];

// Peinados y barbas del mago (ver game/witchHair.js)
export const WIZARD_HAIR_IDS = ["short", "long", "ponytail", "bald"];
export const BEARD_IDS = ["beard", "long", "shaved"];

// Color de pelo con el que se pintan los peinados nuevos cuando el color es el original
export const HAIR_BASE_COLOR = 0x2a2628;

// Colores de la magia del héroe: proyectiles, chispas, círculos rúnicos, destello y nova
export const MAGIC = {
  arcane: { small: 0x9ff8ff, smallGlow: 0x58e6ff, spark: 0x7ff6ff, big: 0xd9a8ff, bigGlow: 0xb060ff, bigSpark: 0xc58bff },
  fire: { small: 0xffd27a, smallGlow: 0xff7a1a, spark: 0xffa040, big: 0xffb070, bigGlow: 0xff4a10, bigSpark: 0xff8a3a },
  venom: { small: 0xc8ff8a, smallGlow: 0x5aff3a, spark: 0x9aff5a, big: 0xb8ff70, bigGlow: 0x3ad02a, bigSpark: 0x8af05a },
  shadow: { small: 0xe0c0ff, smallGlow: 0x7a2aff, spark: 0xb07aff, big: 0xc49aff, bigGlow: 0x5a10c0, bigSpark: 0x9a5aff },
  holy: { small: 0xfff4c0, smallGlow: 0xffc83a, spark: 0xffe27a, big: 0xfff0b0, bigGlow: 0xf0a020, bigSpark: 0xffd050 },
  blossom: { small: 0xffd0dc, smallGlow: 0xff3a6a, spark: 0xff7a9a, big: 0xffb0c4, bigGlow: 0xe0204a, bigSpark: 0xff5a80 },
  frost: { small: 0xe8fcff, smallGlow: 0x3ad8ff, spark: 0xa8f0ff, big: 0xd0f6ff, bigGlow: 0x1aa8e0, bigSpark: 0x7ae0ff },
};

export const MAGIC_IDS = Object.keys(MAGIC);

export const defaultLook = () => ({
  model: "witch",
  robe: "orig",
  trim: "orig",
  skin: "orig",
  hair: "orig",
  hatColor: "orig",
  leather: "orig",
  eyes: "orig",
  hairStyle: "long",
  hairStyleM: "short",
  beard: "beard",
  hat: true,
  cape: true,
  size: 1,
  magic: "arcane",
});

export const lookOption = (group, id) =>
  LOOK_OPTIONS[group].find((o) => o.id === id) ?? LOOK_OPTIONS[group][0];
