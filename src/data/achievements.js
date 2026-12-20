/**
 * Logros: cada uno mide un valor del progreso (P) y se consigue al llegar a "goal".
 * Al conseguirlo se cobra "gold" una sola vez. Nombre y descripción: ach_<id> y ach_<id>Desc en i18n.
 */
import { MAX_RANK } from "./abilities.js";
import { INV_SLOTS } from "./items.js";
import { WEAPONS } from "./weapons.js";

const stat = (key) => (p) => p.stats[key] ?? 0;
const clearedLevel = (idx) => (p) => (p.cleared.includes(idx) ? 1 : 0);

export const ACHIEVEMENTS = [
  { id: "firstKill", icon: "🗡️", goal: 1, gold: 10, value: stat("kills") },
  { id: "kills100", icon: "⚔️", goal: 100, gold: 50, value: stat("kills") },
  { id: "kills1000", icon: "💀", goal: 1000, gold: 200, value: stat("kills") },
  { id: "kills5000", icon: "☠️", goal: 5000, gold: 500, value: stat("kills") },
  { id: "boss1", icon: "👑", goal: 1, gold: 50, value: clearedLevel(5) },
  { id: "world5", icon: "🌋", goal: 1, gold: 250, value: clearedLevel(29) },
  { id: "world10", icon: "✨", goal: 1, gold: 1000, value: clearedLevel(59) },
  { id: "bosses10", icon: "🐉", goal: 10, gold: 300, value: stat("bosses") },
  { id: "hero10", icon: "⭐", goal: 10, gold: 50, value: (p) => p.heroLevel },
  { id: "hero25", icon: "🌟", goal: 25, gold: 150, value: (p) => p.heroLevel },
  { id: "hero50", icon: "💫", goal: 50, gold: 500, value: (p) => p.heroLevel },
  { id: "flawless", icon: "🛡️", goal: 1, gold: 100, value: stat("flawless") },
  { id: "deaths10", icon: "🪦", goal: 10, gold: 50, value: stat("deaths") },
  { id: "rich", icon: "💰", goal: 1000, gold: 100, value: (p) => p.gold },
  { id: "earned10k", icon: "🏦", goal: 10000, gold: 300, value: stat("goldEarned") },
  { id: "fullBag", icon: "🎒", goal: INV_SLOTS, gold: 50, value: (p) => p.inv.length },
  { id: "armory", icon: "⚒️", goal: WEAPONS.length, gold: 200, value: (p) => p.weapons.length },
  { id: "altAbility", icon: "🔀", goal: 1, gold: 30, value: (p) => (p.abilVar.includes(1) ? 1 : 0) },
  {
    id: "maxRank",
    icon: "📈",
    goal: 1,
    gold: 50,
    value: (p) => (p.ranks.some((r) => r >= MAX_RANK) ? 1 : 0),
  },
  {
    id: "allMax",
    icon: "🔱",
    goal: 4,
    gold: 300,
    value: (p) => p.ranks.filter((r) => r >= MAX_RANK).length,
  },
  { id: "elite10", icon: "🥇", goal: 10, gold: 100, value: stat("elites") },
  { id: "goblin", icon: "💨", goal: 1, gold: 50, value: stat("goblins") },
  { id: "chest10", icon: "🎁", goal: 10, gold: 100, value: stat("chests") },
  { id: "practice", icon: "🎯", goal: 1000, gold: 20, value: stat("practiceDmg") },
  { id: "wave5", icon: "🌊", goal: 5, gold: 50, value: (p) => p.endlessBest },
  { id: "wave10", icon: "🌀", goal: 10, gold: 150, value: (p) => p.endlessBest },
  { id: "wave20", icon: "🌪️", goal: 20, gold: 400, value: (p) => p.endlessBest },
  { id: "wave30", icon: "♾️", goal: 30, gold: 800, value: (p) => p.endlessBest },
];

export const achName = (id) => "ach_" + id;

export const achDesc = (id) => "ach_" + id + "Desc";
