/**
 * Objetos de la tienda (precio y bonificaciones) y tamaño del inventario.
 */
export const ITEMS = [
  {
    id: "blade",
    icon: "🗡️",
    price: 70,
    mods: {
      atk: 6,
    },
  },
  {
    id: "amulet",
    icon: "❤️",
    price: 70,
    mods: {
      hp: 40,
    },
  },
  {
    id: "boots",
    icon: "👢",
    price: 80,
    mods: {
      speed: 10,
    },
  },
  {
    id: "gem",
    icon: "💧",
    price: 80,
    mods: {
      mana: 40,
      regen: 2,
    },
  },
  {
    id: "gloves",
    icon: "🧤",
    price: 120,
    mods: {
      atkSpd: 20,
    },
  },
  {
    id: "tome",
    icon: "📘",
    price: 150,
    mods: {
      abil: 20,
    },
  },
  {
    id: "hourglass",
    icon: "⏳",
    price: 160,
    mods: {
      cdr: 12,
    },
  },
  {
    id: "fang",
    icon: "🩸",
    price: 170,
    mods: {
      ls: 6,
    },
  },
  {
    id: "mail",
    icon: "🛡️",
    price: 180,
    mods: {
      armor: 15,
      hp: 20,
    },
  },
  {
    id: "lantern",
    icon: "🏮",
    price: 200,
    mods: {},
    special: "it_lanternDesc",
  },
  {
    id: "orb",
    icon: "⚡",
    price: 240,
    mods: {},
    special: "it_orbDesc",
  },
  {
    id: "feather",
    icon: "🪶",
    price: 300,
    mods: {},
    special: "it_featherDesc",
  },
];

export const itemById = (id) => ITEMS.find((it) => it.id === id);

export const itemName = (id) => "it_" + id;

export const sellPrice = (item) => Math.floor(item.price / 2);

export const INV_SLOTS = 6;
