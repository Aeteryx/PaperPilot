import { $, button } from "../utils/dom.js";
import { dirty } from "../editor/core.js";
import { fileType, modes } from "../editor/languages.js";

export function updatePosition(active, t) {
  $("documentStatus").hidden = !active;
  if (!active) return;
  const position = active.state.selection.main.head;
  const line = active.state.doc.lineAt(position);
  const { encoding, bom, eol } = active.format;
  const endings = { "\r\n": "CRLF", "\n": "LF", "\r": "CR" };
  const encodingLabel = encoding === "utf-8" ? `UTF-8 ${bom.length ? "BOM" : "No BOM"}` : "Shift_JIS";
  $("encodingMenu").options[0].textContent = encodingLabel;
  $("lineEnding").textContent = endings[eol];
  $("languageStatus").textContent = modes[fileType(active.name)]?.[0] ?? t("chooseFormat");
  $("position").textContent = line.number + ":" + (position - line.from + 1);
}

export function renderTabs({ documents, active, locale, t, setActive, closeDocument }) {
  $("tabs").replaceChildren(...documents.map(doc => {
    const tab = document.createElement("div");
    tab.className = "tab";
    const open = button("", () => setActive(doc));
    open.className = "tab-open";
    open.setAttribute("role", "tab");
    open.setAttribute("aria-selected", String(active === doc));
    open.title = doc.path || doc.name;

    const icon = document.createElement("span");
    icon.className = "tab-file-icon";
    icon.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.className = "tab-name";
    name.textContent = doc.name;
    open.append(icon, name);
    if (doc.conflict) {
      const warning = document.createElement("span");
      warning.textContent = "⚠";
      warning.title = t(doc.conflict);
      open.title += " · " + warning.title;
      open.append(warning);
    }

    if (dirty(doc)) {
      const marker = document.createElement("span");
      marker.className = "dirty-dot";
      marker.title = t("unsaved");
      marker.setAttribute("aria-hidden", "true");
      open.setAttribute("aria-description", t("unsaved"));
      open.append(marker);
    }

    const close = button("", () => closeDocument(doc));
    close.className = "tab-close";
    const closeLabel = (locale === "ja" ? "閉じる" : "关闭") + " " + doc.name;
    close.setAttribute("aria-label", closeLabel);
    close.title = closeLabel;
    tab.append(open, close);
    return tab;
  }));
}
