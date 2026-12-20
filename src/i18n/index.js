/**
 * Idiomas: selección, detección automática y la función t() para traducir textos.
 */
import { en } from "./en.js";
import { es } from "./es.js";
import { zh } from "./zh.js";

export const LANGS = ["es", "en", "zh"];

export const LANG_NAMES = {
  es: "Español",
  en: "English",
  zh: "简体中文",
};

const DICTS = {
  es: es,
  en: en,
  zh: zh,
};

const HTML_LANG = {
  es: "es",
  en: "en",
  zh: "zh-CN",
};

let currentLang = "es";

const langListeners = [];

export const getLang = () => currentLang;

export function detectLang() {
  const nav = (navigator.languages?.[0] || navigator.language || "es").toLowerCase();
  return nav.startsWith("zh")
    ? "zh"
    : nav.startsWith("es")
      ? "es"
      : nav.startsWith("en")
        ? "en"
        : "es";
}

export function isLang(v) {
  return v === "es" || v === "en" || v === "zh";
}

export function setLang(lang) {
  currentLang = lang;
  document.documentElement.lang = HTML_LANG[lang];
  document.documentElement.classList.toggle("cjk", lang === "zh");
  document.title = `${DICTS[lang].title} · ${DICTS[lang].subtitle.split("·")[0].trim()}`;
  for (const fn of langListeners) {
    fn();
  }
}

export function onLangChange(fn) {
  langListeners.push(fn);
}

export function t(key, vars) {
  let str = DICTS[currentLang][key] ?? es[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.split("{" + k + "}").join(String(v));
    }
  }
  return str;
}

export function translateDom(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
}
