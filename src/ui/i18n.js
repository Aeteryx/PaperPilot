import { $ } from "../utils/dom.js";
import { languages } from "./menus.js";

const files = import.meta.glob("../../locales/*.json", { eager: true, import: "default" });
const catalogs = Object.fromEntries(Object.keys(languages).map(key => [key, files["../../locales/" + key + ".json"]]));
export const translate = (key, locale) => catalogs[locale].strings[key] ?? key;
export const editorPhrases = locale => catalogs[locale].search;

const labelIds = ["folder", "open", "new", "save", "saveAs", "undo", "redo", "find", "theme", "mkdir", "about"];

export function setLabels({ locale, t, root }) {
  document.documentElement.dataset.uiLocale = locale;
  document.title = "PaperPilot — " + t("subtitle");
  for (const id of labelIds) {
    const control = $(id);
    control.title = t(id);
    control.setAttribute("aria-label", t(id));
    if (!control.classList.contains("icon") && id !== "mkdir") control.textContent = t(id);
  }
  $("locale").querySelector("span").textContent = languages[locale];
  $("locale").setAttribute("aria-label", t("uiLanguage") + " · " + languages[locale]);
  $("rootName").textContent = root?.name ?? t("workspace");
}
