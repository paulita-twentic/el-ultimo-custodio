/**
 * Controles: teclado, ratón y controles táctiles (joystick flotante, tocar para fijar objetivo,
 * joystick pequeño de apuntado (apuntar y soltar para disparar), botones de habilidad con vibración y pausa automática al salir de la app o girar el móvil).
 */
import { Plane, Raycaster, Vector2, Vector3 } from "three";
import { camera, canvas } from "../core/scene.js";
import { $, IS_TOUCH, clamp, dist2D } from "../core/utils.js";
import { ringPulse } from "../fx/effects.js";
import { castAbility } from "./abilities.js";
import { enemies } from "./enemies.js";
import { togglePause } from "./flow.js";
import { DRAG_MAX, aimKind, skillAim } from "./skillAim.js";
import { G, aimInput, cooldowns, hero, mouse, moveInput } from "./state.js";

const keysDown = new Set();

const raycaster = new Raycaster();

const pointerNdc = new Vector2();

const groundPlane = new Plane(new Vector3(0, 1, 0), 0);

const KEY_DIRS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

function updateMouse(ev) {
  pointerNdc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointerNdc, camera);
  raycaster.ray.intersectPlane(groundPlane, mouse);
}

// Elige el enemigo más cercano al punto del suelo bajo el puntero (con margen extra en táctil)
function pickTarget(ev, margin) {
  updateMouse(ev);
  let best = null;
  let bestD = 1e9;
  for (const enemy of enemies) {
    const d = dist2D(mouse, enemy.pos);
    if (d < enemy.r + margin && d < bestD) {
      bestD = d;
      best = enemy;
    }
  }
  hero.target = best;
  if (best) {
    ringPulse(best.pos, 0xff4a4a, best.r * 1.8, 0.3);
  }
  return best;
}

const vibrate = (pattern) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {}
};

function updateKeyInput() {
  let x = 0;
  let z = 0;
  for (const code of keysDown) {
    x += KEY_DIRS[code][0];
    z += KEY_DIRS[code][1];
  }
  moveInput.x = clamp(x, -1, 1);
  moveInput.z = clamp(z, -1, 1);
}

export function initInput() {
  if (!IS_TOUCH) {
    addEventListener("pointermove", updateMouse);
    canvas.addEventListener("pointerdown", (ev) => {
      updateMouse(ev);
      if (G.mode === "play") {
        pickTarget(ev, 0.9);
      }
    });
  }
  addEventListener("keydown", (ev) => {
    if (KEY_DIRS[ev.code]) {
      keysDown.add(ev.code);
      updateKeyInput();
      if (G.mode === "play") {
        ev.preventDefault();
      }
      return;
    }
    if (ev.repeat) {
      return;
    }
    const digit = /^(?:Digit|Numpad)([1-4])$/.exec(ev.code);
    if (digit) {
      castAbility(+digit[1] - 1);
    } else if (ev.code === "Escape" || ev.code === "KeyP") {
      togglePause();
    }
  });
  addEventListener("keyup", (ev) => {
    if (KEY_DIRS[ev.code]) {
      keysDown.delete(ev.code);
      updateKeyInput();
    }
  });
  addEventListener("blur", () => {
    keysDown.clear();
    updateKeyInput();
  });
  addEventListener("contextmenu", (ev) => ev.preventDefault());
  initTouch();
  initFullscreenButton();
  $("pauseBtn").addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    togglePause();
  });
}

function initTouch() {
  const joy = $("joy");
  const knob = $("knob");
  let joyPointer = null;
  let originX = 0;
  let originY = 0;
  let maxR = 1;
  const moveKnob = (ev) => {
    let dx = ev.clientX - originX;
    let dy = ev.clientY - originY;
    const len = Math.hypot(dx, dy);
    if (len > maxR) {
      dx *= maxR / len;
      dy *= maxR / len;
    }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    // Zona muerta circular: evita que el héroe se mueva solo por apoyar el dedo
    const mag = Math.min(len, maxR) / maxR;
    if (mag < 0.12) {
      moveInput.x = moveInput.z = 0;
    } else {
      // Fuera de la zona muerta la velocidad va de 0 a 1 de forma continua
      const scale = (mag - 0.12) / 0.88 / mag;
      moveInput.x = (dx / maxR) * scale;
      moveInput.z = (dy / maxR) * scale;
    }
  };
  const releaseKnob = (ev) => {
    if (ev && ev.pointerId !== joyPointer) {
      return;
    }
    joyPointer = null;
    knob.style.transform = "";
    joy.style.left = joy.style.top = "";
    joy.classList.remove("active");
    moveInput.x = moveInput.z = 0;
  };
  // El joystick empieza donde se apoya el pulgar (en la mitad izquierda de la pantalla)
  const startJoystick = (ev, floating) => {
    joyPointer = ev.pointerId;
    const rect = joy.getBoundingClientRect();
    maxR = (rect.width / 2) * 0.7;
    if (floating) {
      const half = rect.width / 2;
      originX = clamp(ev.clientX, half + 4, innerWidth - half - 4);
      originY = clamp(ev.clientY, half + 4, innerHeight - half - 4);
      joy.style.left = originX - half + "px";
      joy.style.top = originY - half + "px";
    } else {
      originX = rect.left + rect.width / 2;
      originY = rect.top + rect.height / 2;
    }
    joy.classList.add("active");
    try {
      joy.setPointerCapture(ev.pointerId);
    } catch {}
    moveKnob(ev);
    ev.preventDefault();
  };
  joy.addEventListener("pointerdown", (ev) => {
    if (joyPointer === null) {
      startJoystick(ev, false);
    }
  });
  if (IS_TOUCH) {
    canvas.addEventListener("pointerdown", (ev) => {
      if (G.mode !== "play") {
        return;
      }
      if (ev.clientX < innerWidth * 0.45) {
        if (joyPointer === null) {
          startJoystick(ev, true);
        }
      } else if (pickTarget(ev, 1.6)) {
        // Tocar un enemigo en la mitad derecha lo fija como objetivo
        vibrate(8);
      }
    });
  }
  joy.addEventListener("pointermove", (ev) => {
    if (ev.pointerId === joyPointer) {
      moveKnob(ev);
    }
  });
  joy.addEventListener("pointerup", releaseKnob);
  joy.addEventListener("pointercancel", releaseKnob);
  joy.addEventListener("lostpointercapture", releaseKnob);
  initAimStick();
  initSkillButtons();
  // Pausa automática al cambiar de app, bloquear la pantalla o girar el móvil en vertical
  const autoPause = () => {
    if (G.mode === "play") {
      releaseKnob();
      releaseAim();
      cancelSkillAim();
      togglePause();
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      autoPause();
    }
  });
  if (IS_TOUCH) {
    addEventListener("resize", () => {
      if (innerHeight > innerWidth) {
        autoPause();
      }
    });
  }
  // Al pausar o salir de la partida, el joystick vuelve a su sitio
  new MutationObserver(() => {
    if (document.body.dataset.mode !== "play") {
      if (joyPointer !== null) {
        releaseKnob();
      }
      releaseAim();
      cancelSkillAim();
    }
  }).observe(document.body, { attributes: true, attributeFilter: ["data-mode"] });
}

// Joystick de apuntado: mientras se empuja, el ataque básico (y las habilidades) van en esa dirección
let releaseAim = () => {};

function initAimStick() {
  const stick = $("aim");
  const knob = $("aimKnob");
  let aimPointer = null;
  let originX = 0;
  let originY = 0;
  let maxR = 1;
  const moveAim = (ev) => {
    let dx = ev.clientX - originX;
    let dy = ev.clientY - originY;
    const len = Math.hypot(dx, dy);
    if (len > maxR) {
      dx *= maxR / len;
      dy *= maxR / len;
    }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    // Zona muerta: con el dedo apoyado en el centro no se apunta (sigue el ataque automático)
    if (len / maxR < 0.25) {
      aimInput.active = false;
      stick.classList.remove("aiming");
      return;
    }
    const dirLen = Math.hypot(dx, dy);
    aimInput.x = dx / dirLen;
    aimInput.z = dy / dirLen;
    if (!aimInput.active) {
      vibrate(6);
    }
    aimInput.active = true;
    stick.classList.add("aiming");
  };
  releaseAim = (ev) => {
    if (ev && ev.pointerId !== aimPointer) {
      return;
    }
    // Al soltar se dispara: hacia donde se apuntaba, o al enemigo más cercano si solo se tocó.
    // Si se suelta por pausa o al salir de la partida (sin evento de puntero), no se dispara.
    if (ev && aimPointer !== null && ev.type === "pointerup" && G.mode === "play") {
      aimInput.shot = aimInput.active
        ? { x: aimInput.x, z: aimInput.z, t: 1.5 }
        : { auto: true, t: 1.5 };
      vibrate(12);
    }
    aimPointer = null;
    aimInput.active = false;
    knob.style.transform = "";
    stick.classList.remove("active", "aiming");
  };
  stick.addEventListener("pointerdown", (ev) => {
    if (aimPointer !== null) {
      return;
    }
    ev.preventDefault();
    aimPointer = ev.pointerId;
    const rect = stick.getBoundingClientRect();
    originX = rect.left + rect.width / 2;
    originY = rect.top + rect.height / 2;
    maxR = (rect.width / 2) * 0.75;
    stick.classList.add("active");
    try {
      stick.setPointerCapture(ev.pointerId);
    } catch {}
    moveAim(ev);
  });
  stick.addEventListener("pointermove", (ev) => {
    if (ev.pointerId === aimPointer) {
      moveAim(ev);
    }
  });
  stick.addEventListener("pointerup", (ev) => releaseAim(ev));
  stick.addEventListener("pointercancel", (ev) => releaseAim(ev));
  stick.addEventListener("lostpointercapture", (ev) => releaseAim(ev));
}

// Botón de pantalla completa (junto a casa y pausa). Se oculta si el navegador no lo permite,
// como Safari en iPhone o un visor que no deja ponerse en pantalla completa.
function initFullscreenButton() {
  const btn = $("fsBtn");
  if (!btn) {
    return;
  }
  const root = document.documentElement;
  const request = root.requestFullscreen ?? root.webkitRequestFullscreen;
  const enabled = document.fullscreenEnabled ?? document.webkitFullscreenEnabled;
  if (!request || enabled === false) {
    btn.hidden = true;
    return;
  }
  const current = () => document.fullscreenElement ?? document.webkitFullscreenElement;
  const sync = () => btn.classList.toggle("on", !!current());
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
  btn.addEventListener("click", () => {
    try {
      if (current()) {
        (document.exitFullscreen ?? document.webkitExitFullscreen)?.call(document);
        return;
      }
      Promise.resolve(request.call(root, { navigationUI: "hide" }))
        .then(() => screen.orientation?.lock?.("landscape"))
        .catch(() => {});
    } catch {}
  });
}

// Botones de habilidad. En ordenador (ratón) se lanzan al pulsar. En móvil, las habilidades que
// se pueden apuntar se mantienen, se arrastran y se lanzan al soltar (ver skillAim.js)
let cancelSkillAim = () => {};

function initSkillButtons() {
  const abil = $("abil");
  let pointer = null;
  let slotEl = null;
  let originX = 0;
  let originY = 0;
  const DEAD = 14;
  const cast = (idx, aimed) => {
    const before = cooldowns[idx];
    skillAim.casting = aimed;
    try {
      castAbility(idx);
    } finally {
      skillAim.casting = false;
    }
    if (IS_TOUCH) {
      // Vibración corta si se lanza; doble si no se puede (recarga o sin maná)
      vibrate(cooldowns[idx] > before ? 15 : [6, 40, 6]);
    }
  };
  const reset = () => {
    pointer = null;
    slotEl?.classList.remove("aiming");
    slotEl = null;
    skillAim.idx = -1;
    skillAim.active = false;
  };
  cancelSkillAim = reset;
  abil.addEventListener("pointerdown", (ev) => {
    const slot = ev.target.closest(".slot");
    if (!slot) {
      return;
    }
    ev.preventDefault();
    const idx = +slot.id.slice(1);
    // Ratón, habilidades sin apuntado, o no disponible (recarga o sin maná): se lanza ya
    const ready = cooldowns[idx] <= 0 && G.mode === "play";
    if (!IS_TOUCH || !aimKind(idx) || !ready || pointer !== null) {
      cast(idx, false);
      return;
    }
    pointer = ev.pointerId;
    slotEl = slot;
    const r = slot.getBoundingClientRect();
    originX = r.left + r.width / 2;
    originY = r.top + r.height / 2;
    skillAim.idx = idx;
    skillAim.active = false;
    try {
      abil.setPointerCapture(ev.pointerId);
    } catch {}
  });
  abil.addEventListener("pointermove", (ev) => {
    if (ev.pointerId !== pointer) {
      return;
    }
    const dx = ev.clientX - originX;
    const dy = ev.clientY - originY;
    const len = Math.hypot(dx, dy);
    if (len < DEAD) {
      // De vuelta en el centro: se deja de apuntar (al soltar aquí se cancela)
      if (skillAim.active) {
        skillAim.active = false;
        slotEl.classList.remove("aiming");
      }
      return;
    }
    skillAim.x = dx / len;
    skillAim.z = dy / len;
    skillAim.mag = Math.min(1, (len - DEAD) / (DRAG_MAX - DEAD));
    if (!skillAim.active) {
      skillAim.active = true;
      skillAim.wasActive = true;
      slotEl.classList.add("aiming");
      vibrate(6);
    }
  });
  const finish = (ev) => {
    if (ev.pointerId !== pointer) {
      return;
    }
    const idx = skillAim.idx;
    const aimed = skillAim.active;
    const cancelled = !aimed && skillAim.wasActive;
    skillAim.wasActive = false;
    reset();
    if (ev.type === "pointerup" && G.mode === "play" && !cancelled) {
      // Toque rápido: apuntado automático; arrastrado: hacia donde se apuntaba
      cast(idx, aimed);
    }
  };
  abil.addEventListener("pointerup", finish);
  abil.addEventListener("pointercancel", finish);
}
