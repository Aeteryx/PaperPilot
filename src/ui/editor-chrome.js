import { tabsToClose } from "../filesystem/workspace.js";
import { formatLabel } from "../filesystem/encoding.js";
import { $, button } from "../utils/dom.js";
import { dirty } from "../editor/core.js";
import { fileType, modes } from "../editor/languages.js";

export function updatePosition(active, t) {
  $("documentStatus").hidden = !active;
  $("position").hidden = !active;
  if (!active) return;
  const position = active.state.selection.main.head;
  const line = active.state.doc.lineAt(position);
  const { guessed, eol } = active.format;
  const endings = { "\r\n": "CRLF", "\n": "LF", "\r": "CR" };
  $("encodingMenu").textContent = formatLabel(active.format) + (guessed ? " · " + t("guess") : "") + " ▾";
  $("lineEnding").textContent = endings[eol];
  $("languageStatus").textContent = modes[fileType(active.name)]?.[0] ?? t("chooseFormat");
  $("position").textContent = line.number + ":" + (position - line.from + 1);
}

function releaseTabMenu(event) {
  if (event.newState !== "closed") return;
  const menu = event.currentTarget;
  menu.replaceChildren();
  menu.onkeydown = null;
  menu.removeAttribute("aria-label");
}

function showTabMenu(event, doc, documents, t, closeTabs) {
  event.preventDefault();
  const menu = $("tabMenu");
  const actions = ["closeCurrent", "closeOthers", "closeLeft", "closeRight", "closeAll"];
  const items = actions.map(key => {
    const item = button(t(key), () => {
      menu.hidePopover();
      closeTabs(key, doc);
    });
    item.dataset.operation = key;
    item.setAttribute("role", "menuitem");
    item.disabled = !tabsToClose(documents, key, doc).length;
    return item;
  });
  menu.ontoggle = releaseTabMenu;
  menu.replaceChildren(...items);
  menu.setAttribute("aria-label", doc.name);
  menu.onkeydown = event => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const enabled = items.filter(item => !item.disabled);
    const index = enabled.indexOf(document.activeElement);
    const step = event.key === "ArrowUp" ? -1 : 1;
    const next = event.key === "Home" ? 0 : event.key === "End" ? enabled.length - 1 :
      (index + step + enabled.length) % enabled.length;
    enabled[next].focus();
  };
  menu.showPopover();
  const anchor = event.currentTarget.getBoundingClientRect();
  menu.style.left = Math.max(6, Math.min(event.clientX || anchor.left, innerWidth - menu.offsetWidth - 6)) + "px";
  menu.style.top = Math.max(6, Math.min(event.clientY || anchor.bottom, innerHeight - menu.offsetHeight - 6)) + "px";
  items[0].focus({ preventScroll: true });
}

export function renderTabs({ documents, active, t, setActive, closeDocument, closeTabs }) {
  $("tabBar").hidden = !documents.length;
  $("editZoom").hidden = !active;
  $("closeAll").title = t("closeAll");
  $("closeAll").setAttribute("aria-label", t("closeAll"));
  if ($("tabMenu").matches(":popover-open")) $("tabMenu").hidePopover();
  $("tabs").replaceChildren(...documents.map(doc => {
    const tab = document.createElement("div");
    tab.className = "tab";
    tab.oncontextmenu = event => showTabMenu(event, doc, documents, t, closeTabs);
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
    const closeLabel = t("close") + " " + doc.name;
    close.setAttribute("aria-label", closeLabel);
    close.title = closeLabel;
    tab.append(open, close);
    return tab;
  }));
}
