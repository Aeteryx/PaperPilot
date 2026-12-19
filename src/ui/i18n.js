import { $ } from "../utils/dom.js";
import chinese from "../../locales/zh-CN.json";
import japanese from "../../locales/ja-JP.json";

const catalogs = { zh: chinese, ja: japanese };
export const translate = (key, locale) => catalogs[locale].strings[key] ?? key;
export const editorPhrases = locale => catalogs[locale].search;

const labelIds = ["folder", "open", "new", "save", "saveAs", "undo", "redo", "find", "theme", "mkdir", "about"];

export function setLabels({ locale, t, root }) {
  document.documentElement.lang = locale === "ja" ? "ja" : "zh-CN";
  for (const id of labelIds) {
    const control = $(id);
    control.title = t(id);
    control.setAttribute("aria-label", t(id));
    if (!control.classList.contains("icon") && id !== "mkdir") control.textContent = t(id);
  }
  $("empty").textContent = t("empty");
  $("locale").textContent = locale === "ja" ? "简体中文" : "日本語";
  $("rootName").textContent = root?.name ?? t("workspace");
}
