/**
 * Armas del mago: cambian el ataque básico y se ven en su mano.
 * Se compran una vez en la tienda (no ocupan inventario) y se equipan en la pestaña Héroe.
 *
 * Campos de "mods": atkMul (multiplica el daño de ataque), atkSpd (% vel. de ataque),
 * abil (% poder de habilidad). Campos de "hit" (efecto del ataque básico al impactar):
 * burn (fracción del daño que se hace además como quemadura en burnTime s),
 * slow (fracción de ralentización durante slowTime s), pierce (enemigos extra que atraviesa).
 */
export const WEAPONS = [
  { id: "staff", icon: "🪄", price: 0, mods: {}, hit: {} },
  { id: "wand", icon: "🥢", price: 120, mods: { atkMul: 0.75, atkSpd: 45 }, hit: {} },
  { id: "ember", icon: "🔥", price: 180, mods: {}, hit: { burn: 0.3, burnTime: 2 } },
  { id: "frost", icon: "❄️", price: 180, mods: {}, hit: { slow: 0.35, slowTime: 1.5 } },
  { id: "void", icon: "🔮", price: 260, mods: { atkSpd: -15 }, hit: { pierce: 1 } },
  { id: "codex", icon: "📖", price: 320, mods: { atkMul: 0.9, abil: 20 }, hit: {} },
];

export const DEFAULT_WEAPON = "staff";

export const weaponById = (id) => WEAPONS.find((w) => w.id === id);

export const weaponName = (id) => "wp_" + id;

export const weaponDesc = (id) => "wp_" + id + "Desc";
