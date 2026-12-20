/**
 * Panel superpuesto genérico (menús) y utilidades para enlazar botones.
 */
import { $, TEST_MODE } from "../core/utils.js";
import { saveLang } from "../game/save.js";
import { LANGS, LANG_NAMES, getLang, isLang, setLang, t } from "../i18n/index.js";

let rerenderPanel = null;

export function showPanel(html, bind, cls = "", keepScroll = false) {
  const panel = $("panel");
  const draw = (keepScroll) => {
    const body = panel.querySelector(".camp-body");
    const bodyScroll = body ? body.scrollTop : 0;
    const panelScroll = panel.scrollTop;
    panel.className = "panel " + cls;
    panel.innerHTML = html();
    if (keepScroll) {
      panel.scrollTop = panelScroll;
      const body = panel.querySelector(".camp-body");
      if (body) {
        body.scrollTop = bodyScroll;
      }
    } else {
      panel.scrollTop = 0;
    }
    bind?.(panel);
    panel.querySelectorAll("[data-lang]").forEach(
      (btn) =>
        (btn.onclick = () => {
          const lang = btn.dataset.lang;
          if (isLang(lang)) {
            saveLang(lang);
            setLang(lang);
          }
        }),
    );
  };
  rerenderPanel = draw;
  draw(keepScroll);
  $("overlay").hidden = false;
  if (!TEST_MODE && !keepScroll) {
    panel.querySelector("button.go")?.focus({
      preventScroll: true,
    });
  }
}

export function hidePanel() {
  $("overlay").hidden = true;
  rerenderPanel = null;
}

export function refreshPanel() {
  rerenderPanel?.(true);
}

export const langButtons = () =>
  `<div class="langs">${LANGS.map((lang) => `<button type="button" data-lang="${lang}" class="${lang === getLang() ? "on" : ""}" lang="${lang === "zh" ? "zh-CN" : lang}">${LANG_NAMES[lang]}</button>`).join("")}</div>`;

export function bindButtons(root, handlers) {
  for (const [id, fn] of Object.entries(handlers)) {
    const el = root.querySelector("#" + id);
    if (el) {
      el.onclick = fn;
    }
  }
}

export const para = (key, cls = "") => `<p${cls ? ` class="${cls}"` : ""}>${t(key)}</p>`;
