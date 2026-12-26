import { redo, undo } from "@codemirror/commands";
import { openSearchPanel, closeSearchPanel, searchPanelOpen } from "@codemirror/search";
import { createEditor, dirty } from "./editor/core.js";
import { fileType, previewType, modes } from "./editor/languages.js";
import { bindGlobalShortcuts, editorShortcuts } from "./editor/shortcuts.js";
import { renderTools } from "./editor/toolbar.js";
import { createFileManager } from "./filesystem/file-manager.js";
import { saveFile } from "./filesystem/file-save.js";
import { createWorkspace } from "./filesystem/workspace.js";
import { createSession } from "./filesystem/session.js";
import { monitorWorkspace } from "./filesystem/monitor.js";
import { createDialogs } from "./ui/dialogs.js";
import { localImage, previewFile } from "./filesystem/preview-files.js";
import { createScrollSync } from "./preview/scroll.js";
import { createPreview } from "./preview/preview.js";
import { renderTabs, updatePosition } from "./ui/editor-chrome.js";
import { createExplorer } from "./ui/explorer.js";
import { setLabels, translate } from "./ui/i18n.js";
import { createReading } from "./ui/reading.js";
import { createLayout } from "./ui/layout.js";
import { requestNewFile } from "./ui/new-file.js";
import { applyTheme, themeExtension } from "./ui/theme.js";
import { bindMenus, initialLocale } from "./ui/menus.js";
import { decodeForOpen, formatLabel, maxFileBytes } from "./filesystem/encoding.js";
import { version } from "../package.json";
import { configureChrome } from "./ui/chrome.js";
import { $ } from "./utils/dom.js";

const documents = [];
const selection = {};
let active, busy, monitor;
// Browser locale controls page-wide font fallback, independently of UI translations.
function applyBrowserLanguage() {
  document.documentElement.lang = navigator.language || navigator.languages?.[0] || "";
}
applyBrowserLanguage();
window.addEventListener("languagechange", () => reading.reflow(applyBrowserLanguage));

let locale = initialLocale(localStorage.locale, navigator.languages);
let dark = localStorage.theme === "dark";
const t = key => translate(key, locale);
const dialogs = createDialogs(t);
const filePath = doc => doc?.path || doc?.name;
const sync = createScrollSync($("preview"), $("syncScroll"), t);
const reading = createReading(() => active, () => editor.view, sync);
const preview = createPreview($("preview"), t, () => report("missingHeading"), (doc, type, error, valid) => {
  dialogs.failure(error, { operation: "preview", language: type.toUpperCase(), path: filePath(doc), valid })
    .then(choice => {
      if (choice === "stale") doc.previewWarned = false;
      if (choice === "backEdit" && active === doc) {
        if (layout.onlyPreview) layout.togglePreview();
        editor.view?.focus();
      }
    });
}, {
  rendered: sync.rendered,
  capturePreview: reading.capturePreview,
  restorePreview: reading.restorePreview,
  replaceImage: reading.replaceImage,
  image: (doc, path) => localImage(workspace.root, doc.path, path),
  open: action(async (doc, path, fragment) => {
    const root = workspace.root;
    const { handle, path: relative } = await previewFile(root, doc.path, path);
    if (doc !== active || root !== workspace.root) return;
    if (!/\.(md|markdown|txt|log|csv|tsv|ini|conf|toml|html?|sql|sh)$/i.test(relative) && !fileType(relative)) {
      throw new Error("workspaceLink");
    }
    const only = !!fragment && layout.onlyPreview;
    const opened = await files.fileDocument(await handle.getFile(), handle, relative);
    if (!opened && !await active?.handle?.isSameEntry(handle)) return;
    if (fragment && previewType(active.name) === "md") {
      active.previewJump = fragment;
      if (only) layout.togglePreview();
      else schedulePreview();
    }
  }, "openFailed")
});
function schedulePreview() {
  const type = active ? previewType(active.name) : "";
  sync.prepare(active, type, editor.view, !$("previewPane").hidden && !$("editPane").hidden);
  preview(active, type);
}

const save = action(() => saveActive(false));
const saveAs = action(() => saveActive(true));
const editor = createEditor({
  t,
  shortcuts: editorShortcuts(save, saveAs),
  getTheme: () => themeExtension(dark, locale),
  onUpdate(_doc, update) {
    if (update.geometryChanged || update.heightChanged) sync.invalidate();
    if (update.docChanged) {
      refreshTabs();
      explorer.updateMarkers();
      schedulePreview();
    }
    updatePosition(active, t);
  }
});
const layout = createLayout({
  beforeChange: reading.beforeChange,
  canPreview: () => Boolean(active && previewType(active.name)),
  schedulePreview() {
    schedulePreview();
    reading.restoreEditor();
  },
  requestMeasure: () => editor.view?.requestMeasure(),
  renderTools: refreshTools,
  t
});
const workspace = createWorkspace({
  documents, action,
  fileDocument: (...args) => files.fileDocument(...args),
  dirty,
  prepareTree: (directory, paths) => explorer.prepareTree(directory, paths),
  refreshTree: () => explorer.refresh(),
  confirmSwitch: (current, next, pending) => dialogs.show({
    title: t("switchWorkspace"), tone: "warning",
    message: t("saveBeforeSwitch").replace("{count}", pending.length),
    path: current?.name ?? t("noFolder"), status: "→ " + next.name,
    files: pending.map(filePath),
    choices: ["cancel", "discardSwitch", "saveAll"], safe: "cancel", danger: "discardSwitch"
  }),
  confirmClose: pending => dialogs.show({
    title: t("closeFiles"), tone: "warning",
    message: t("saveBeforeClose").replace("{count}", pending.length),
    files: pending.map(filePath),
    choices: ["cancel", "discardClose", "saveAll"], safe: "cancel", danger: "discardClose"
  }),
  async savePending(doc) {
    const saved = await saveActive(false, undefined, false, doc);
    if (!saved && documents.includes(doc) && active !== doc) setActive(doc);
    return saved;
  },
  onDirectoryChange() {
    $("notice").textContent = "";
    const next = documents.includes(active) ? active : documents.at(-1);
    if (next && next === active) {
      explorer.updateMarkers();
      refreshTabs();
      monitor?.resume();
      schedulePreview();
    } else setActive(next);
  }
});
const files = createFileManager({
  documents, workspace, selection, t, dialogs, setActive,
  createEditorState: editor.createState,
  requestNewFile: previous => requestNewFile(t, previous),
  async onEntriesChanged() {
    await explorer.refresh();
    syncMode();
    refreshTabs();
  },
  onCreated: path => explorer.reveal(path)
});
const explorer = createExplorer({
  documents, workspace, selection, t, action, report, getActive: () => active,
  fileDocument: files.fileDocument,
  manage: files.manage
});

const pendingReports = new Set();
async function report(key, error) {
  if (pendingReports.has(key)) return;
  pendingReports.add(key);
  try {
    const title = { folderError: "folderFailed", restoreError: "restoreFailed", sessionError: "sessionFailed",
      missingHeading: "missingHeading" }[key] || "error";
    const choice = await dialogs.show({ title: t(title), message: key === "missingHeading" ? t("checkHeading") : t(key),
      path: key === "missingHeading" ? filePath(active) : workspace.root?.name,
      detail: error?.message, choices: key === "folderError" ? ["close", "retry"] : ["close"] });
    if (choice === "retry") await explorer.refresh().catch(err => dialogs.failure(err, { operation: title, path: workspace.root?.name }));
  } finally {
    pendingReports.delete(key);
  }
}

async function authorize(handle) {
  if (!await dialogs.confirm("authorize", handle.name)) return false;
  return await handle.requestPermission({ mode: "read" }) === "granted";
}

const session = createSession({ workspace, explorer, documents, getActive: () => active,
  files, setActive, authorize, report, capture: reading.capture });

function action(fn, operation, path) {
  return async (...args) => {
    if (busy || document.querySelector("dialog[open]")) return;
    const doc = active;
    busy = true;
    try {
      await fn(...args);
    } catch (error) {
      if (error.name !== "AbortError") {
        const tool = ["validate", "format", "compact"].includes(operation);
        if (tool && doc) doc.previewWarned = true;
        const choice = await dialogs.failure(error, { operation, path: path || (tool || operation === "openFailed" && fn === reopen ? filePath(doc) : undefined),
          language: doc && modes[fileType(doc.name)]?.[0], ...error.context });
        if (choice === "backEdit" && doc === active) editor.view?.focus();
      }
    } finally {
      busy = false;
      session.remember();
      monitor?.flush();
    }
  };
}

const closeTabs = action(async (operation, reference) => {
  const index = documents.indexOf(active);
  if (!await workspace.closeTabs(operation, reference)) return;
  if (documents.includes(active)) {
    refreshTabs();
    explorer.updateMarkers();
    return;
  }
  const next = documents.includes(reference) ? reference : documents[Math.min(index, documents.length - 1)];
  setActive(next);
});
$("closeAll").onclick = () => closeTabs("closeAll");

function refreshTabs() {
  renderTabs({ documents, active, t, setActive, closeDocument, closeTabs });
  const warning = $("diskWarning");
  warning.hidden = !active?.conflict;
  if (!warning.hidden) {
    const operation = active.conflict === "externalChange" ? "reloadDisk" : "saveAs";
    warning.textContent = "⚠ " + t(active.conflict) + " · " + t(operation);
    warning.onclick = operation === "saveAs" ? saveAs : action(() => reopen(active.format.guessed ? undefined : active.format.encoding), "openFailed", filePath(active));
  }
}

function refreshTools() {
  renderTools({
    active, editor: editor.view, t, action, onlyPreview: layout.onlyPreview,
    togglePreview: layout.togglePreview, toggleWrap: () => reading.reflow(() => editor.toggleWrap(active))
  });
}

function setActive(doc) {
  reading.beforeChange();
  if (active && active !== doc) delete active.previewJump;
  active = doc;
  monitor?.resume();
  if (!busy) session.remember();
  layout.resetPreview();
  editor.mount(doc);
  explorer.updateMarkers();
  // Refresh the language compartment when a renamed, inactive tab is reopened.
  editor.syncLanguage(doc);
  $("empty").hidden = Boolean(doc);
  if (!doc) $("notice").textContent = "";
  refreshTabs();
  refreshTools();
  updatePosition(active, t);
  layout.apply();
}

async function closeDocument(doc) {
  if (busy) return;
  if (dirty(doc) && !await dialogs.confirm("dirty", filePath(doc))) return;
  if (!documents.includes(doc)) return;
  const index = documents.indexOf(doc);
  documents.splice(index, 1);
  if (doc !== active) session.remember();
  if (doc === active) setActive(documents[Math.min(index, documents.length - 1)]);
  else refreshTabs();
  explorer.updateMarkers();
}

function syncMode() {
  reading.beforeChange();
  editor.syncLanguage(active);
  layout.resetPreview();
  refreshTools();
  layout.apply();
  updatePosition(active, t);
}

async function promptActive(doc) {
  const version = doc.diskVersion;
  const modified = dirty(doc);
  const missing = doc.conflict !== "externalChange";
  const choice = await dialogs.show({
    title: t(missing ? doc.conflict : modified ? "bothChanged" : "diskChanged"),
    message: t(missing ? "unavailableMessage" : modified ? "bothMessage" : "reloadQuestion"),
    path: filePath(doc), tone: "warning",
    status: missing ? t(doc.conflict) : t("diskTime") + " " + new Date(doc.checkedAt).toLocaleTimeString(),
    choices: missing ? ["keepEditing", "saveAs"] : modified ? ["discardReload", "saveCopy", "keepEditing"] : ["keep", "reloadDisk"],
    danger: "discardReload", safe: missing || modified ? "keepEditing" : "keep",
    valid: () => active === doc && doc.diskVersion === version && document.hasFocus()
  });
  if (choice === "stale" || doc !== active || version !== doc.diskVersion) return;
  doc.acknowledged = version;
  if (choice === "reloadDisk" || choice === "discardReload") await reopen(doc.format.guessed ? undefined : doc.format.encoding);
  if (choice === "saveAs" || choice === "saveCopy") await saveActive(true);
}

async function saveActive(as, target, copyOnly = false, pending) {
  const doc = pending ?? active;
  if (!doc) return;
  if (target || doc.format.guessed) {
    const status = formatLabel(doc.format) + (target ? " → " + formatLabel(target) : "");
    const choice = await dialogs.show({
      title: t(target ? "convert" : "save"), path: filePath(doc), status, tone: "warning",
      message: [doc.format.guessed && t("checkGuess"), target && t("convertMessage")].filter(Boolean).join(" "),
      choices: ["cancel", copyOnly ? "saveCopy" : "save"], safe: "cancel"
    });
    if (!["save", "saveCopy"].includes(choice) || (!pending && active !== doc)) return;
  }
  const originalType = doc && fileType(doc.name);
  const originalPreview = doc && previewType(doc.name);
  let saved;
  try {
    saved = await saveFile({ doc, documents, workspace, dialogs, as, target, copyOnly });
  } catch (error) {
    if (error.name === "AbortError") return;
    if (pending && active !== doc) setActive(doc);
    const encoding = error.character || ["invalidEncoding", "unsupportedEncoding"].includes(error.message);
    const result = await dialogs.failure(error, { operation: "saveFailed", path: filePath(doc),
      choices: error.message === "saveTooLarge" ? ["backEdit"] :
        encoding ? (copyOnly ? ["backEdit"] : ["utfCopy", "backEdit"]) : ["close", "saveAs", "retry"] });
    if (doc !== active) return;
    if (result === "backEdit") editor.view?.focus();
    if (result === "utfCopy") return saveActive(true, { encoding: "utf-8", bom: [239, 187, 191] }, true, pending);
    if (result === "retry" || result === "saveAs") return saveActive(result === "saveAs" || as, target, copyOnly, pending);
    return;
  }
  if (!saved) {
    refreshTabs();
    explorer.updateMarkers();
    return;
  }
  if (active === doc && (originalType !== fileType(doc.name) || originalPreview !== previewType(doc.name))) syncMode();
  else if (active === doc && as) schedulePreview();
  $("notice").textContent = t("saved");
  refreshTabs();
  refreshTools();
  updatePosition(active, t);
  if (pending) explorer.updateMarkers();
  else await explorer.refresh().catch(error => report("folderError", error));
  return true;
}

function labels() {
  setLabels({ locale, t, root: workspace.root });
  explorer.updateEmpty();
  chrome.labels();
  layout.updateToggle();
  schedulePreview();
  explorer.updateMarkers();
  refreshTabs();
  refreshTools();
  updatePosition(active, t);
}

async function reopen(encoding) {
  const doc = active;
  if (!doc || (dirty(doc) && !await dialogs.confirm("reopenDirty", filePath(doc)))) return;
  const previous = doc.state.doc;
  const file = doc.handle ? await doc.handle.getFile() : doc.source;
  if (!file) return;
  if (file.size > maxFileBytes) throw new Error("tooLarge");
  if (file.size >= 5 * 1024 ** 2 && !await dialogs.confirm("large", filePath(doc))) return;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = await decodeForOpen(bytes, encoding, (suggested, failed, preview) =>
    dialogs.chooseEncoding(filePath(doc), suggested, failed, preview));
  if (!format) return;
  if (!documents.includes(doc) || doc.state.doc !== previous) return;
  Object.assign(doc, { source: file, bytes, format, original: format.text, conflict: false, checkedBytes: undefined, diskVersion: undefined, acknowledged: undefined });
  doc.state = editor.createState(doc);
  if (active === doc) setActive(doc);
  else refreshTabs();
  explorer.updateMarkers();
  $("notice").textContent = t("reopened");
}

const chrome = configureChrome({ t, version, onZoom: reading.reflow });
const create = action(() => files.createEntry(false), "createFailed");
$("folder").onclick = workspace.selectFolder;
$("open").onclick = workspace.openFiles;
$("new").onclick = create;
$("mkdir").onclick = action(() => files.createEntry(true), "createFailed");
$("save").onclick = save;
$("saveAs").onclick = saveAs;
$("undo").onclick = () => editor.view && undo(editor.view);
$("redo").onclick = () => editor.view && redo(editor.view);
$("find").onclick = () => editor.view && openSearchPanel(editor.view);
bindMenus(t, () => active, key => {
  const searching = editor.view && searchPanelOpen(editor.view.state);
  if (searching) closeSearchPanel(editor.view);
  locale = key;
  localStorage.locale = locale;
  $("notice").textContent = "";
  labels();
  editor.refreshAppearance();
  if (searching) openSearchPanel(editor.view);
}, action(reopen, "openFailed"), action(target => saveActive(false, target)));
$("theme").onclick = () => {
  dark = !dark;
  localStorage.theme = dark ? "dark" : "light";
  reading.reflow(() => {
    applyTheme(dark);
    editor.refreshAppearance();
  });
};

window.addEventListener("beforeunload", event => {
  if (documents.some(dirty)) {
    event.preventDefault();
    event.returnValue = true;
  }
});

bindGlobalShortcuts({ save, saveAs, open: workspace.openFiles });
workspace.bindDrop();
layout.bind();
applyTheme(dark);
labels();
layout.apply();
busy = true;
session.restore().finally(() => {
  busy = false;
  monitor = monitorWorkspace({ workspace, documents, explorer, busy: () => busy, report,
    getActive: () => active, promptActive: action(promptActive, "openFailed"),
    changed() {
      refreshTabs();
      explorer.updateMarkers();
    }
  });
});



