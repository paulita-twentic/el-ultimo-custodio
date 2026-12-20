/**
 * Logros: comprueba los que se acaban de conseguir, paga su oro y muestra un aviso arriba.
 */
import { ACHIEVEMENTS, achName } from "../data/achievements.js";
import { t } from "../i18n/index.js";
import { P } from "./progress.js";

export const achValue = (a, prog = P) => Math.min(a.goal, a.value(prog));

/** Marca como conseguidos los logros completados; devuelve los nuevos. */
export function checkAchievements() {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!P.ach.includes(a.id) && a.value(P) >= a.goal) {
      P.ach.push(a.id);
      P.gold += a.gold;
      fresh.push(a);
    }
  }
  for (const a of fresh) {
    queueToast(a);
  }
  return fresh;
}

const queue = [];
let showing = false;
let box = null;

function queueToast(a) {
  queue.push(a);
  if (!showing) {
    nextToast();
  }
}

function nextToast() {
  const a = queue.shift();
  if (!a) {
    showing = false;
    box?.classList.remove("on");
    return;
  }
  showing = true;
  if (!box) {
    box = document.createElement("div");
    box.id = "achToast";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.innerHTML = "";
  const ic = document.createElement("span");
  ic.className = "ic";
  ic.textContent = a.icon;
  const tx = document.createElement("span");
  tx.className = "tx";
  const small = document.createElement("small");
  small.textContent = t("achUnlocked");
  const b = document.createElement("b");
  b.textContent = t(achName(a.id));
  const g = document.createElement("em");
  g.textContent = "+" + a.gold + " 🪙";
  tx.append(small, b);
  box.append(ic, tx, g);
  box.classList.remove("on");
  void box.offsetWidth;
  box.classList.add("on");
  setTimeout(() => {
    box.classList.remove("on");
    setTimeout(nextToast, 350);
  }, 2600);
}
