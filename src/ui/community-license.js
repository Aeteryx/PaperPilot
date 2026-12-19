import english from "../../LICENSE?raw";
import chinese from "../../LICENSE.zh-CN.txt?raw";
import japanese from "../../LICENSE.ja-JP.txt?raw";
import { $ } from "../utils/dom.js";

const agreements = { "zh-CN": chinese, "ja-JP": japanese, en: english };

function display(language) {
  const body = $("licenseText");
  const [title, ...lines] = agreements[language].split(/\r?\n/);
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
  const open = $("aboutLicense");
  select.onchange = () => display(select.value);
  open.onclick = () => {
    select.value = document.documentElement.lang === "ja" ? "ja-JP" : "zh-CN";
    display(select.value);
    $("communityLicense").showModal();
  };
  return () => {
    select.setAttribute("aria-label", t("licenseLanguage"));
    open.title = t("licenseLink");
    $("licenseClose").textContent = t("close");
  };
}
