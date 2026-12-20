/**
 * Estado de la partida en curso (G), datos del héroe en juego, enfriamientos y entrada de movimiento.
 */
import { Vector3 } from "three";

export const G = {
  mode: "load",
  time: 0,
  cleared: false,
  queue: [],
  spawnT: 0,
  flowT: 0,
  levelIdx: 0,
  power: 1,
  featherUsed: false,
  orbCount: 0,
  runXp: 0,
  runGold: 0,
  // Tipo de partida: "level" (nivel normal), "practice" (campo de práctica) o "endless" (oleadas)
  run: "level",
  maxAlive: 5,
  bossInfo: null,
  tookDamage: false,
  wave: 0,
  runKills: 0,
};

export const hero = {
  pos: new Vector3(),
  r: 0.6,
  target: null,
  invuln: 0,
  faceT: 0,
  fx: 0,
  fz: 1,
  atkT: 0,
};

export const cooldowns = [0, 0, 0, 0];

export const moveInput = {
  x: 0,
  z: 0,
};

// Joystick de apuntado (móvil): dirección normalizada, si se está apuntando y el disparo
// pendiente al soltarlo ({ x, z, t } con dirección, { auto: true, t } si solo se tocó)
export const aimInput = {
  x: 0,
  z: 0,
  active: false,
  shot: null,
};

export const mouse = new Vector3(0, 0, 4);

export const cooldownMax = [1, 1, 1, 1];
