/**
 * Utilidades generales: acceso al DOM, matemáticas pequeñas y flags de la URL (?test, ?touch).
 */
export const $ = (id) => document.getElementById(id);

export const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const rand = (min, max) => min + Math.random() * (max - min);

export const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);

const urlParams = new URLSearchParams(location.search);

export const TEST_MODE = urlParams.has("test");

export const IS_TOUCH = urlParams.has("touch") || matchMedia("(pointer:coarse)").matches;

export const TILE = 2;

export function escapeHtml(str) {
  return str.replace(
    /[&<>"]/g,
    (ch) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
      })[ch],
  );
}

export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
