import english from "../../LICENSE?raw";
import { languages, languageIcon } from "./menus.js";
import { $ } from "../utils/dom.js";

const translations = import.meta.glob("../../LICENSE.*.txt", { eager: true, query: "?raw", import: "default" });

function display(language) {
  const body = $("licenseText");
  const [title, ...lines] = (language === "en-US" ? english : translations["../../LICENSE." + language + ".txt"]).split(/\r?\n/);
  $("licenseTitle").textContent = title;
  body.lang = language;
  body.replaceChildren();
  let list;
  for (const line of lines) {
    if (!line) continue;
    const item = line.startsWith("• ");
    if (item && !list) {
      list = document.createElement("ul");
      body.append(list);
    }
    if (!item) list = undefined;
    const el = document.createElement(item ? "li" : /^\d+\. /.test(line) ? "h3" : "p");
    el.textContent = item ? line.slice(2) : line;
    (list ?? body).append(el);
  }
  body.scrollTop = 0;
}

export function bindCommunityLicense(t) {
  const select = $("licenseLanguage");
  for (const [key, name] of Object.entries(languages)) {
    const option = new Option(name, key);
    option.lang = key;
    if (CSS.supports("appearance", "base-select")) {
      const icon = languageIcon(key);
      icon.dataset.glyph = icon.textContent;
      icon.textContent = "";
      option.prepend(icon);
    }
    select.add(option);
  }
  const open = $("aboutLicense");
  select.onchange = () => display(select.value);
  open.onclick = () => {
    select.value = document.documentElement.lang;
    display(select.value);
    $("communityLicense").showModal();
  };
  return () => {
    select.setAttribute("aria-label", t("licenseLanguage"));
    open.title = t("licenseLink");
    $("licenseClose").textContent = t("close");
  };
}
