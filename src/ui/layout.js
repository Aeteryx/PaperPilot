import { $ } from "../utils/dom.js";

export function createLayout({ canPreview, schedulePreview, requestMeasure, beforeChange, renderTools, t }) {
  let split = localStorage.split !== "false";
  let onlyPreview = false;

  function updateToggle() {
    const control = $("layoutToggle");
    control.hidden = !canPreview();
    control.dataset.layout = split ? "split" : "single";
    const label = t(split ? "switchSingle" : "switchSplit");
    control.title = label;
    control.setAttribute("aria-label", label);
  }

  function layout() {
    const showPreview = canPreview() && (split || onlyPreview);
    $("preview").hidden = !showPreview;
    $("previewPane").hidden = !showPreview;
    $("editPane").hidden = Boolean(showPreview && !split);
    $("previewDivider").hidden = !(showPreview && split);
    updateToggle();
    schedulePreview();
    requestMeasure();
  }

  function divider(id, property, min, max, defaultSize, relative) {
    const control = $(id);
    let start, initial;
    const saved = Number(localStorage.getItem(id)) || defaultSize;
    function resize(value) {
      const width = Math.round(Math.max(min, Math.min(max, value)));
      document.documentElement.style.setProperty(property, width + (relative ? "%" : "px"));
      localStorage.setItem(id, String(width));
      requestMeasure();
    }
    const measure = () => Number(localStorage.getItem(id)) || defaultSize;
    resize(saved);
    control.onpointerdown = event => {
      start = event.clientX;
      initial = measure();
      control.setPointerCapture(event.pointerId);
    };
    control.onpointermove = event => {
      if (!control.hasPointerCapture(event.pointerId)) return;
      const delta = event.clientX - start;
      resize(initial + (relative ? delta * 100 / control.parentElement.clientWidth : delta));
    };
    control.ondblclick = () => resize(defaultSize);
    control.onkeydown = event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      resize(measure() + (event.key === "ArrowLeft" ? -1 : 1) * (relative ? 3 : 12));
    };
  }

  function togglePreview() {
    beforeChange();
    split = false;
    localStorage.split = "false";
    onlyPreview = !onlyPreview;
    layout();
    renderTools();
  }

  function resetPreview() {
    onlyPreview = false;
  }

  function bind() {
    $("layoutToggle").onclick = () => {
      beforeChange();
      split = !split;
      onlyPreview = false;
      localStorage.split = String(split);
      layout();
      renderTools();
    };
    divider("sideDivider", "--sidebar", 130, 440, 224, false);
    divider("previewDivider", "--editor", 25, 75, 50, true);
  }

  return { apply: layout, togglePreview, resetPreview, bind, updateToggle, get onlyPreview() { return onlyPreview; } };
}
