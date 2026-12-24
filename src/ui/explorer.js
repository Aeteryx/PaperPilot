import { $, button } from "../utils/dom.js";
import { updateFileIcon } from "./file-icon.js";
import { dirty } from "../editor/core.js";

export function createExplorer({ workspace, documents, selection, t, action, report, fileDocument, manage, getActive }) {
  const expanded = new Set();
  let renderRevision = 0;

  let listing = [];
  let rootEmpty = false;

  function updateEmpty() {
    $("empty").textContent = t(!workspace.root ? "empty" : rootEmpty ? "emptyFolder" : "chooseFile");
  }

  async function scan(directory, entries, path = "", query = "", opened = expanded) {
    const items = [];
    for await (const entry of directory.values()) items.push(entry);
    items.sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
    for (const handle of items) {
      const key = path ? `${path}/${handle.name}` : handle.name;
      const folder = handle.kind === "directory";
      const open = folder && (opened.has(key) || Boolean(query));
      const index = entries.length;
      entries.push({ handle, directory, path, key, folder, open });
      if (open) await scan(handle, entries, key, query, opened);
      if (query && !handle.name.toLowerCase().includes(query) && entries.length === index + 1) entries.pop();
    }
    return items.length;
  }

  function renderTree(entries) {
    const fragment = document.createDocumentFragment();
    for (const { handle, directory, path, key, folder, open } of entries) {
      const row = button("", action(async () => {
        selection.current = { handle, parent: directory, key };
        if (handle.kind === "directory") {
          if (expanded.has(key)) expanded.delete(key);
          else expanded.add(key);
          await refreshTree();
        } else {
          await fileDocument(await handle.getFile(), handle, key);
          updateTreeMarkers();
        }
      }, "openFailed", key));
      row.dataset.path = key;
      row.className = "file-row";
      row.dataset.kind = handle.kind;
      row.title = key;
      if (folder) row.setAttribute("aria-expanded", String(open));
      const arrow = document.createElement("span");
      arrow.className = "tree-arrow";
      arrow.textContent = folder ? (open ? "▾" : "▸") : "";
      const icon = document.createElement("span");
      icon.className = "tree-icon";
      icon.setAttribute("aria-hidden", "true");
      const name = document.createElement("span");
      name.className = "tree-name";
      name.textContent = handle.name;
      const status = document.createElement("span");
      status.className = "tree-status";
      row.append(arrow, icon, name, status);
      row.style.paddingInlineStart = `${8 + 14 * path.split("/").filter(Boolean).length}px`;
      row.oncontextmenu = event => {
        event.preventDefault();
        selection.current = { handle, parent: directory, key };
        updateTreeMarkers();
        showFileMenu(event);
      };
      fragment.append(row);
    }
    return fragment;
  }

  function updateTreeMarkers() {
    const opened = new Map(documents.map(doc => [doc.path, doc]));
    for (const row of $("tree").querySelectorAll("button[data-path]")) {
      const doc = opened.get(row.dataset.path);
      const modified = doc && dirty(doc);
      const signals = [];
      if (modified) signals.push(t("unsaved"));
      if (doc?.conflict) signals.push(t(doc.conflict));
      const status = row.querySelector(".tree-status");
      if (doc || row.querySelector(".unsaved-file")) {
        updateFileIcon(row.querySelector(".tree-icon"), doc, Boolean(modified), t("unsaved"));
      }
      status.textContent = doc?.conflict ? "⚠" : "";
      status.title = signals.join(" · ");
      row.setAttribute("aria-label", [row.title, ...signals].join(" · "));
      row.classList.toggle("active-file", Boolean(doc && getActive() === doc));
      row.classList.toggle("selected", row.dataset.kind === "directory" && row.dataset.path === selection.current?.key);
    }
  }

  async function refreshTree(background = false) {
    const rootName = $("rootName");
    if (!background) rootName.textContent = workspace.root?.name ?? t("workspace");
    rootName.title = workspace.root?.name ?? "";
    const revision = ++renderRevision;
    const filter = $("fileFilter");
    filter.hidden = !workspace.root;
    const entries = [];
    const query = filter.value.trim().toLowerCase();
    const count = workspace.root ? await scan(workspace.root, entries, "", query) : 0;
    if (revision !== renderRevision) return;
    // An empty search result does not mean the directory is empty.
    if (rootEmpty !== (count === 0)) {
      rootEmpty = count === 0;
      updateEmpty();
    }
    if (background && entries.length === listing.length && entries.every(({key, folder, open}, i) =>
      listing[i].key === key && listing[i].folder === folder && listing[i].open === open)) return;
    listing = entries;
    const selected = selection.current;
    if (!query && selected && !entries.some(item => item.key === selected.key && item.handle.kind === selected.handle.kind)) {
      selection.current = undefined;
      document.querySelector(".file-menu")?.remove();
    }
    $("tree").replaceChildren(renderTree(entries));
    updateTreeMarkers();
  }

  function showFileMenu(event) {
    document.querySelector(".file-menu")?.remove();
    const menu = document.createElement("div");
    menu.className = "file-menu";
    menu.style.top = `${Math.min(event.clientY, innerHeight - 130)}px`;
    menu.style.left = `${Math.min(event.clientX, innerWidth - 140)}px`;
    for (const operation of ["rename", "move", "remove"]) {
      menu.append(button(t(operation), action(async () => {
        menu.remove();
        await manage(operation);
      }, operation, selection.current?.key)));
    }
    document.body.append(menu);
    requestAnimationFrame(() => document.addEventListener("pointerdown", click => {
      if (!menu.contains(click.target)) menu.remove();
    }, { once: true }));
  }

  async function prepareTree(directory, paths) {
    const entries = [];
    await scan(directory, entries, "", "", new Set(paths));
    const fragment = renderTree(entries);
    return () => {
      ++renderRevision;
      listing = entries;
      rootEmpty = entries.length === 0;
      updateEmpty();
      selection.current = undefined;
      document.querySelector(".file-menu")?.remove();
      expanded.clear();
      for (const path of paths) expanded.add(path);
      $("fileFilter").value = "";
      $("fileFilter").hidden = false;
      $("rootName").textContent = $("rootName").title = directory.name;
      tree.replaceChildren(fragment);
      tree.scrollTop = 0;
    };
  }

  async function reveal(path) {
    expanded.add(path);
    await refreshTree();
  }

  const tree = $("tree");
  const sidebar = tree.parentElement;
  sidebar.addEventListener("click", event => {
    if (event.target !== sidebar && event.target !== tree) return;
    selection.current = undefined;
    updateTreeMarkers();
  });

  $("fileFilter").oninput = () => {
    refreshTree().catch(error => report("folderError", error));
  };

  return { refresh: refreshTree, updateEmpty, updateMarkers: updateTreeMarkers, prepareTree, reveal, expanded };
}

