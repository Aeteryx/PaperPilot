import { redo, undo } from "@codemirror/commands";
import { openSearchPanel } from "@codemirror/search";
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
import { createPreview } from "./preview/preview.js";
import { renderTabs, updatePosition } from "./ui/editor-chrome.js";
import { createExplorer } from "./ui/explorer.js";
import { setLabels, translate } from "./ui/i18n.js";
import { createLayout } from "./ui/layout.js";
import { requestNewFile } from "./ui/new-file.js";
import { applyTheme, themeExtension } from "./ui/theme.js";
import { decode } from "./filesystem/encoding.js";
import { version } from "../package.json";
import { configureChrome } from "./ui/chrome.js";
import { $ } from "./utils/dom.js";

const documents = [];
const selection = {};
let active, busy, monitor;
let locale = localStorage.locale === "ja" ? "ja" : "zh";
let dark = localStorage.theme === "dark";
const t = key => translate(key, locale);
const dialogs = createDialogs(t);
const filePath = doc => doc?.path || doc?.name;
const preview = createPreview($("preview"), t, () => report("missingHeading"), (doc, type, error, valid) => {
  dialogs.failure(error, { operation: "preview", language: type.toUpperCase(), path: filePath(doc), valid })
    .then(choice => {
      if (choice === "stale") doc.previewWarned = false;
      if (choice === "backEdit" && active === doc) {
        if (layout.onlyPreview) layout.togglePreview();
        editor.view?.focus();
      }
    });
});
const schedulePreview = () => preview(active, active ? previewType(active.name) : "");

const save = action(() => saveActive(false));
const saveAs = action(() => saveActive(true));
const editor = createEditor({
  shortcuts: editorShortcuts(save, saveAs),
  getTheme: () => themeExtension(dark, locale),
  onUpdate(_doc, update) {
    if (update.docChanged) {
      refreshTabs();
      explorer.updateMarkers();
      schedulePreview();
    }
    updatePosition(active, t);
  }
});
const layout = createLayout({
  canPreview: () => Boolean(active && previewType(active.name)),
  schedulePreview,
  requestMeasure: () => editor.view?.requestMeasure(),
  renderTools: refreshTools,
  t
});
const workspace = createWorkspace({
  documents, action,
  fileDocument: (...args) => files.fileDocument(...args),
  async onDirectoryChange(expanded) {
    await explorer.reset(expanded);
    refreshTools();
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
  files, setActive, authorize, report });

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

function refreshTabs() {
  renderTabs({ documents, active, locale, t, setActive, closeDocument });
  const warning = $("diskWarning");
  warning.hidden = !active?.conflict;
  if (!warning.hidden) {
    const operation = active.conflict === "externalChange" ? "reloadDisk" : "saveAs";
    warning.textContent = "⚠ " + t(active.conflict) + " · " + t(operation);
    warning.onclick = operation === "saveAs" ? saveAs : action(() => reopen(active.format.encoding), "openFailed", filePath(active));
  }
}

function refreshTools() {
  renderTools({
    active, editor: editor.view, t, action, onlyPreview: layout.onlyPreview,
    togglePreview: layout.togglePreview
  });
}

function setActive(doc) {
  active = doc;
  monitor?.resume();
  if (!busy) session.remember();
  layout.resetPreview();
  editor.mount(doc);
  explorer.updateMarkers();
  // Refresh the language compartment when a renamed, inactive tab is reopened.
  editor.syncLanguage(doc);
  $("empty").hidden = Boolean(doc);
  refreshTabs();
  refreshTools();
  updatePosition(active, t);
  layout.apply();
}

async function closeDocument(doc) {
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
  if (choice === "reloadDisk" || choice === "discardReload") await reopen(doc.format.encoding);
  if (choice === "saveAs" || choice === "saveCopy") await saveActive(true);
}

async function saveActive(as) {
  const doc = active;
  const originalType = doc && fileType(doc.name);
  const originalPreview = doc && previewType(doc.name);
  let saved;
  try {
    saved = await saveFile({ doc, documents, workspace, dialogs, as });
  } catch (error) {
    if (error.name === "AbortError") return;
    const encoding = /^Shift_JIS:|^invalidEncoding$|^unsupportedEncoding$/.test(error.message);
    const result = await dialogs.failure(error, { operation: "saveFailed", path: filePath(doc),
      choices: encoding ? ["backEdit"] : ["close", "saveAs", "retry"] });
    if (doc !== active) return;
    if (result === "backEdit") editor.view?.focus();
    if (result === "retry" || result === "saveAs") return saveActive(result === "saveAs" || as);
    return;
  }
  if (!saved) {
    refreshTabs();
    explorer.updateMarkers();
    return;
  }
  if (active === doc && (originalType !== fileType(doc.name) || originalPreview !== previewType(doc.name))) syncMode();
  $("notice").textContent = t("saved");
  refreshTabs();
  refreshTools();
  updatePosition(active, t);
  await explorer.refresh().catch(error => report("folderError", error));
}

function labels() {
  setLabels({ locale, t, root: workspace.root });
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
  if (file.size > 50 * 1024 ** 2) throw new Error("tooLarge");
  if (file.size >= 5 * 1024 ** 2 && !await dialogs.confirm("large", filePath(doc))) return;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = decode(bytes, encoding);
  if (!documents.includes(doc) || doc.state.doc !== previous) return;
  Object.assign(doc, { bytes, format, original: format.text, conflict: false, checkedBytes: undefined, diskVersion: undefined, acknowledged: undefined });
  doc.state = editor.createState(doc);
  if (active === doc) setActive(doc);
  else refreshTabs();
  explorer.updateMarkers();
  $("notice").textContent = t("reopened");
}

const chrome = configureChrome({ t, version, reopen: action(reopen, "openFailed"),
  requestMeasure: () => editor.view?.requestMeasure() });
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
$("locale").onclick = () => {
  locale = locale === "ja" ? "zh" : "ja";
  localStorage.locale = locale;
  labels();
  editor.refreshAppearance();
};
$("theme").onclick = () => {
  dark = !dark;
  localStorage.theme = dark ? "dark" : "light";
  applyTheme(dark);
  editor.refreshAppearance();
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



