import { bindCommunityLicense } from "./community-license.js";
import { renderThirdParty } from "./third-party.js";
import { $, button } from "../utils/dom.js";

function zoomControl(container, pane, property, label, t, requestMeasure) {
  let scale = Number(localStorage.getItem(container.id)) || 100;
  const less = button("−", () => apply(scale - 10));
  const reset = button("", () => apply(100));
  const more = button("+", () => apply(scale + 10));
  container.append(less, reset, more);

  function apply(next) {
    scale = Math.max(50, Math.min(200, next));
    pane.style.setProperty(property, scale / 100);
    reset.textContent = scale + "%";
    less.disabled = scale === 50;
    more.disabled = scale === 200;
    localStorage.setItem(container.id, String(scale));
    requestMeasure();
  }
  apply(scale);
  return () => {
    container.setAttribute("role", "group");
    container.setAttribute("aria-label", t(label));
    for (const [control, key] of [[less, "zoomOut"], [reset, "zoomReset"], [more, "zoomIn"]]) {
      control.title = t(key);
      control.setAttribute("aria-label", t(key));
    }
  };
}

function aboutSection(title, description) {
  const section = document.createElement("section");
  const heading = document.createElement("h3");
  heading.textContent = title;
  const paragraph = document.createElement("p");
  paragraph.textContent = description;
  section.append(heading, paragraph);
  return section;
}

function renderAboutFeatures(t) {
  const body = $("aboutFeatures");
  const previousTab = body.querySelector('[role="tab"][aria-selected="true"]')?.id;
  const preview = aboutSection(t("aboutPreviewTitle"), t("aboutPreview"));
  preview.className = "about-preview";
  const formats = document.createElement("dl");
  for (const [name, description] of [
    ["Markdown", "aboutPreviewMarkdown"], ["JSON", "aboutPreviewJson"],
    ["XML", "aboutPreviewXml"], ["SVG", "aboutPreviewSvg"], ["YAML", "aboutPreviewYaml"]
  ]) {
    const term = document.createElement("dt");
    term.textContent = name;
    const detail = document.createElement("dd");
    detail.textContent = t(description);
    formats.append(term, detail);
  }
  preview.append(formats);

  const tablist = document.createElement("div");
  tablist.className = "about-tabs";
  tablist.setAttribute("role", "tablist");
  tablist.setAttribute("aria-label", t("about"));
  const keys = ["aboutCode", "aboutWorkspace", "aboutFiles", "aboutInterface", "aboutShortcuts", "aboutThirdParty"];
  const panels = keys.map(key => {
    const description = key === "aboutShortcuts" ? "aboutShortcutsNote" : key;
    const section = aboutSection(t(key + "Title"), t(description));
    section.id = key + "Panel";
    section.setAttribute("role", "tabpanel");
    section.setAttribute("aria-labelledby", key + "Tab");
    section.tabIndex = 0;
    return section;
  });
  const shortcutSection = panels[keys.indexOf("aboutShortcuts")];
  shortcutSection.className = "about-shortcuts";
  const shortcuts = document.createElement("dl");
  for (const [label, keys] of [
    ["open", "Ctrl/⌘ + O"],
    ["save", "Ctrl/⌘ + S"], ["saveAs", "Ctrl/⌘ + Shift + S"],
    ["find", "Ctrl/⌘ + F"], ["undo", "Ctrl/⌘ + Z"],
    ["redo", "Ctrl + Y / ⌘ + Shift + Z"], ["indent", "Tab"]
  ]) {
    const name = document.createElement("dt");
    name.textContent = t(label);
    const detail = document.createElement("dd");
    const key = document.createElement("kbd");
    key.textContent = keys;
    detail.append(key);
    shortcuts.append(name, detail);
  }
  shortcutSection.append(shortcuts);

  const tabs = keys.map((key, index) => {
    const tab = button(t(key + "Title"), () => select(index));
    tab.type = "button";
    tab.id = key + "Tab";
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panels[index].id);
    return tab;
  });

  function select(index) {
    if (keys[index] === "aboutThirdParty") renderThirdParty(panels[index], t);
    tabs.forEach((tab, position) => {
      const selected = position === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[position].hidden = !selected;
    });
  }

  tablist.addEventListener("keydown", event => {
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    let next;
    switch (event.key) {
      case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
      case "ArrowRight": next = (index + 1) % tabs.length; break;
      case "Home": next = 0; break;
      case "End": next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    select(next);
    tabs[next].focus();
  });

  select(Math.max(0, tabs.findIndex(tab => tab.id === previousTab)));
  tablist.append(...tabs);
  body.replaceChildren(preview, tablist, ...panels);
}

export function configureChrome({ t, version, reopen, requestMeasure }) {
  const licenseLabels = bindCommunityLicense(t);
  const encodings = $("encodingMenu");
  encodings.replaceChildren(new Option("", ""), new Option("", "utf-8"), new Option("", "shift_jis"));
  encodings.onchange = () => {
    const value = encodings.value;
    encodings.selectedIndex = 0;
    if (value) reopen(value);
  };
  $("about").onclick = () => $("aboutDialog").showModal();
  const zoomLabels = [
    zoomControl($("editZoom"), $("edit"), "--editor-scale", "zoomEditor", t, requestMeasure),
    zoomControl($("previewZoom"), $("preview"), "--preview-scale", "zoomPreview", t, requestMeasure)
  ];
  return {
    labels() {
      $("fileFilter").placeholder = t("fileFilter");
      $("fileFilter").setAttribute("aria-label", t("fileFilter"));
      encodings.setAttribute("aria-label", t("reopenEncoding"));
      encodings.title = t("reopenEncoding");
      encodings.options[1].textContent = t("reopenUtf8");
      encodings.options[2].textContent = t("reopenSjis");
      $("aboutVersion").textContent = t("version") + " " + version;
      $("aboutPurpose").textContent = t("aboutPurpose");
      $("aboutClose").textContent = t("close");
      licenseLabels();
      renderAboutFeatures(t);
      zoomLabels.forEach(label => label());
    }
  };
}
