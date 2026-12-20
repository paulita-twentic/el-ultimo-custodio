/**
 * Apuntar habilidades en móvil, estilo MOBA: se mantiene pulsado el botón de la habilidad,
 * se arrastra para elegir dirección y distancia (se ve un indicador en el suelo) y al soltar
 * se lanza. Un toque rápido la lanza sola hacia el enemigo más cercano, como antes.
 * Si se arrastra y se vuelve al centro del botón antes de soltar, se cancela.
 */
import { CircleGeometry, Group, Mesh, PlaneGeometry, RingGeometry } from "three";
import { glowMaterial, scene } from "../core/scene.js";
import { isWall } from "../world/level.js";
import { P, abVal } from "./progress.js";
import { hero } from "./state.js";

// Alcance máximo de las habilidades de zona (igual que en abilities.js)
export const SKILL_REACH = 11;

// Arrastre en píxeles que equivale al alcance máximo
export const DRAG_MAX = 70;

// Estado del arrastre: idx de la habilidad, dirección normalizada y fuerza (0..1)
export const skillAim = {
  idx: -1,
  x: 0,
  z: 1,
  mag: 0,
  active: false,
  // si en este arrastre se llegó a apuntar (para cancelar al volver al centro)
  wasActive: false,
  // true justo mientras se lanza la habilidad apuntada (lo lee aimDirection)
  casting: false,
};

/** Tipo de apuntado de cada botón: "line" (proyectil o salto), "area" (zona) o null (sin apuntar). */
export function aimKind(idx) {
  const alt = P.abilVar?.[idx];
  if (alt) {
    return idx === 0 ? "line" : idx === 1 ? "area" : idx === 3 ? "area" : null;
  }
  return idx === 0 ? "line" : idx === 1 ? "area" : idx === 2 ? "line" : null;
}

/** Dirección y distancia para aimDirection() mientras se lanza una habilidad apuntada. */
export function skillAimDirection() {
  if (!skillAim.casting) {
    return null;
  }
  return { dx: skillAim.x, dz: skillAim.z, d: Math.max(1, skillAim.mag * SKILL_REACH) };
}

let group = null;
let line = null;
let area = null;

function build() {
  group = new Group();
  const lineGeo = new PlaneGeometry(0.7, 1);
  lineGeo.rotateX(-Math.PI / 2);
  lineGeo.translate(0, 0, 0.5);
  line = new Mesh(lineGeo, glowMaterial(0x7fe9ff, 0.45, true));
  area = new Group();
  const ring = new Mesh(new RingGeometry(0.94, 1, 48).rotateX(-Math.PI / 2), glowMaterial(0xffc06a, 0.9, true));
  const fill = new Mesh(new CircleGeometry(1, 48).rotateX(-Math.PI / 2), glowMaterial(0xff8a3a, 0.22, true));
  area.add(ring, fill);
  group.add(line, area);
  group.renderOrder = 3;
  line.renderOrder = 3;
  scene.add(group);
}

// Largo de la línea según la habilidad: el salto muestra dónde caerás
function lineLength(idx) {
  if (idx === 2 && !P.abilVar?.[2]) {
    let jump = Math.min(Math.max(1, skillAim.mag * SKILL_REACH), abVal(2, "dist"));
    while (jump > 0 && isWall(hero.pos.x + skillAim.x * jump, hero.pos.z + skillAim.z * jump)) {
      jump -= 0.5;
    }
    return Math.max(0.5, jump);
  }
  return 12;
}

/** Se llama cada frame: coloca o esconde el indicador en el suelo. */
export function updateSkillIndicator() {
  const show = skillAim.active && skillAim.idx >= 0;
  if (!group) {
    if (!show) {
      return;
    }
    build();
  }
  group.visible = show;
  if (!show) {
    return;
  }
  const kind = aimKind(skillAim.idx);
  const angle = Math.atan2(skillAim.x, skillAim.z);
  line.position.set(hero.pos.x, 0.14, hero.pos.z);
  line.rotation.y = angle;
  if (kind === "area") {
    const reach = Math.max(1, skillAim.mag * SKILL_REACH);
    const radius = abVal(skillAim.idx, "radius") || 3;
    line.scale.set(0.5, 1, reach);
    area.visible = true;
    area.position.set(hero.pos.x + skillAim.x * reach, 0.15, hero.pos.z + skillAim.z * reach);
    area.scale.set(radius, 1, radius);
  } else {
    line.scale.set(1, 1, lineLength(skillAim.idx));
    area.visible = false;
  }
}
