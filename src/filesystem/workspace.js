export function tabsToClose(tabs, operation, reference) {
  if (operation === "closeAll") return tabs.slice();
  const index = tabs.indexOf(reference);
  if (index < 0) return [];
  switch (operation) {
    case "closeCurrent": return [reference];
    case "closeOthers": return tabs.filter(doc => doc !== reference);
    case "closeLeft": return tabs.slice(0, index);
    case "closeRight": return tabs.slice(index + 1);
    default: return [];
  }
}

export function createWorkspace({ documents, fileDocument, action, prepareTree, refreshTree,
  dirty, confirmSwitch, confirmClose, savePending, onDirectoryChange }) {
  let root;

  async function relativePath(handle) {
    return (await root?.resolve(handle))?.join("/");
  }

  const selectFolder = action(async () => {
    if (!window.showDirectoryPicker) throw new Error("unsupported");
    const directory = await showDirectoryPicker({ mode: "readwrite" });
    await adoptDirectory(directory);
  }, "folder");

  async function adoptDirectory(directory, expanded = []) {
    if (root && await directory.isSameEntry(root)) {
      await refreshTree();
      return true;
    }

    // Stage the new tree without touching the visible workspace. On first
    // opening a folder, retain tabs already inside it, including edits.
    const tabs = documents.slice();
    const retained = new Map();
    if (!root) {
      for (const doc of tabs) {
        if (!doc.handle) continue;
        const parts = await directory.resolve(doc.handle);
        if (parts) retained.set(doc, parts.join("/"));
      }
    }
    let commitTree = await prepareTree(directory, expanded);
    const closing = tabs.filter(doc => !retained.has(doc));
    const approved = await approveClose(tabs, closing, directory, async () => {
      // Permissions and directory contents may have changed during a dialog.
      commitTree = await prepareTree(directory, expanded);
    });
    if (!approved) return false;

    root = directory;
    documents.splice(0, documents.length, ...retained.keys());
    for (const [doc, path] of retained) doc.path = path;
    commitTree();
    onDirectoryChange();
    return true;
  }

  // Keep every tab mounted until all affected files have been dealt with.
  async function approveClose(tabs, closing, directory, recheck) {
    const pending = closing.filter(dirty);
    const versions = closing.map(doc => doc.state.doc);
    const unchanged = () => documents.length === tabs.length && tabs.every((doc, i) => documents[i] === doc) &&
      closing.every((doc, i) => doc.state.doc === versions[i]);

    if (pending.length) {
      const choice = directory ? await confirmSwitch(root, directory, pending) : await confirmClose(pending);
      if (!unchanged()) return false;
      if (choice === "saveAll") {
        for (const doc of pending) {
          if (!unchanged() || !await savePending(doc) || dirty(doc)) return false;
        }
      } else if (choice !== (directory ? "discardSwitch" : "discardClose")) return false;
      if (recheck) await recheck();
    }
    return unchanged;
  }

  async function closeTabs(operation, reference) {
    const tabs = documents.slice();
    const closing = tabsToClose(tabs, operation, reference);
    if (!closing.length || !await approveClose(tabs, closing)) return false;
    const removed = new Set(closing);
    documents.splice(0, documents.length, ...tabs.filter(doc => !removed.has(doc)));
    return true;
  }

  const openFiles = action(async () => {
    if (window.showOpenFilePicker) {
      for (const handle of await showOpenFilePicker({ multiple: true })) {
        await fileDocument(await handle.getFile(), handle, await relativePath(handle));
      }
    } else {
      const input = document.createElement("input");
      input.type = "file";
      input.multiple = true;
      input.onchange = action(async () => {
        for (const file of input.files) await fileDocument(file);
      });
      input.click();
    }
  }, "openFailed");

  function bindDrop() {
    document.addEventListener("dragover", event => {
      if (event.dataTransfer.types.includes("Files")) event.preventDefault();
    });
    document.addEventListener("drop", event => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      const items = [...event.dataTransfer.items].filter(item => item.kind === "file");
      return action(async () => {
        // Request all handles within the drop event, before the first await.
        const entries = await Promise.all(items.map(async item => {
          const file = item.getAsFile();
          return { file, handle: await item.getAsFileSystemHandle?.() };
        }));
        const folders = entries.filter(entry => entry.handle?.kind === "directory");
        if (folders.length > 1) throw new Error("oneFolder");
        if (folders.length && !await adoptDirectory(folders[0].handle)) return;
        for (const { handle, file } of entries) {
          if (handle?.kind === "directory") continue;
          if (handle) await fileDocument(await handle.getFile(), handle, await relativePath(handle));
          else if (file) await fileDocument(file);
        }
      }, "openFailed")();
    });
  }

  return { get root() { return root; }, relativePath, selectFolder, adoptDirectory, closeTabs, openFiles, bindDrop };
}
