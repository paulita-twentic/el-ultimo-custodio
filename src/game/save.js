/**
 * Guardado y carga en localStorage (partida e idioma).
 */
import { isLang } from "../i18n/index.js";
import { P, sanitize, setProgress } from "./progress.js";

const SAVE_KEY = "custodio.save.v1";

const LANG_KEY = "custodio.lang";

export function saveGame() {
  try {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        v: 1,
        savedAt: Date.now(),
        progress: P,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function readSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      return null;
    }
    const data = JSON.parse(raw);
    return data && data.v === 1 ? sanitize(data.progress) : null;
  } catch {
    return null;
  }
}

export function hasSave() {
  return readSave() !== null;
}

export function loadGame() {
  const prog = readSave();
  if (prog) {
    setProgress(prog);
  }
  return !!prog;
}

export function deleteSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {}
}

export function saveLang(lang) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {}
}

export function loadLang() {
  try {
    const lang = localStorage.getItem(LANG_KEY);
    return isLang(lang) ? lang : null;
  } catch {
    return null;
  }
}
