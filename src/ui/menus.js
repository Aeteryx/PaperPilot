import { $, button } from "../utils/dom.js";
import { fileEncodings, formatLabel, groups, label } from "../filesystem/encoding.js";

export const languages = {
  "zh-CN": "简体中文", "zh-TW": "繁體中文", "ja-JP": "日本語", "en-US": "English",
  "ko-KR": "한국어", "de-DE": "Deutsch", "fr-FR": "Français", "es-ES": "Español",
  "pt-BR": "Português (Brasil)", "ru-RU": "Русский"
};

const glyphs = { "zh-CN": "简", "zh-TW": "繁", "ja-JP": "あ", "ko-KR": "한" };

export function languageIcon(key) {
  const icon = document.createElement("span");
  icon.className = "language-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = glyphs[key] ?? key.slice(0, 2).toUpperCase();
  return icon;
}

export function initialLocale(saved, preferred) {
  for (const value of [saved, ...preferred]) {
    if (!value) continue;
    if (/^zh-(Hant|TW|HK|MO)/i.test(value)) return "zh-TW";
    const match = Object.keys(languages).find(key => key.split("-")[0] === value.toLowerCase().split("-")[0]);
    if (match) return match;
  }
  return "en-US";
}

export function encodingOptions(t, reopen = false) {
  const select = document.createElement("select");
  select.setAttribute("aria-label", t("encoding"));
  for (const [group, names] of Object.entries(groups)) {
    const section = document.createElement("optgroup");
    section.label = t(group);
    for (const [i, entry] of fileEncodings.entries()) {
      if (!names.includes(entry.encoding) || (reopen && entry.bom.length)) continue;
      section.append(new Option(reopen ? label(entry.encoding) : formatLabel(entry), i));
    }
    select.append(section);
  }
  return select;
}

function menu(id, above, build) {
  const anchor = $(id);
  const panel = document.createElement("div");
  panel.popover = "auto";
  panel.className = "picker";
  document.body.append(panel);
  anchor.popoverTargetElement = panel;
  panel.addEventListener("beforetoggle", event => {
    if (event.newState !== "open") return;
    const rect = anchor.getBoundingClientRect();
    panel.style.right = Math.max(8, innerWidth - rect.right) + "px";
    if (above) panel.style.bottom = innerHeight - rect.top + 6 + "px";
    else panel.style.top = rect.bottom + 6 + "px";
    panel.replaceChildren();
    build(panel);
  });
}

export function bindMenus(t, getDoc, change, reopen, convert) {
  menu("locale", false, panel => {
    for (const [key, name] of Object.entries(languages)) {
      const item = button(name, () => {
        panel.hidePopover();
        change(key);
      });
      item.dataset.locale = key;
      item.prepend(languageIcon(key));
      item.setAttribute("aria-pressed", key === document.documentElement.dataset.uiLocale);
      panel.append(item);
    }
  });
  menu("encodingMenu", true, panel => {
    const doc = getDoc();
    if (!doc) return;
    for (const [key, reading] of [["reopenEncoding", true], ["convert", false]]) {
      const select = encodingOptions(t, reading);
      select.value = fileEncodings.findIndex(item => item.encoding === doc.format.encoding &&
        item.bom.length === (reading ? 0 : doc.format.bom.length));
      select.setAttribute("aria-label", t(key));
      const run = button(t(key), () => {
        panel.hidePopover();
        if (doc !== getDoc()) return;
        const entry = fileEncodings[select.value];
        if (reading) reopen(entry.encoding);
        else convert(entry);
      });
      panel.append(select, run);
    }
  });
}
