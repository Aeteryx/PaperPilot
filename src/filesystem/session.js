import { EditorSelection } from "@codemirror/state";

// Handles can be structured-cloned into IndexedDB. Keep each tab's key in sessionStorage.
function connect() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("paperpilot-workspaces", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sessions");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function createSession({ workspace, explorer, documents, getActive, files, setActive, authorize, report, capture }) {
  let db, key, ready = false;

  // IndexedDB may not finish an asynchronous write during a fast reload.
  // Only the active view needs a synchronous fallback. Never store file text.
  const fallback = "paperPilotReading";
  function stash() {
    const doc = getActive();
    if (!ready || !doc?.handle || !doc.viewId) return;
    capture();
    try {
      sessionStorage.setItem(fallback, JSON.stringify({ id: doc.viewId, reading: doc.reading }));
    } catch { /* IndexedDB still has the last checkpoint if storage is full. */ }
  }
  window.addEventListener("beforeunload", stash);
  let pending;
  function schedule() {
    clearTimeout(pending);
    pending = setTimeout(stash, 300);
  }
  const workspacePane = document.getElementById("workspace");
  workspacePane.addEventListener("scroll", schedule, true);
  workspacePane.addEventListener("toggle", schedule, true);
  window.addEventListener("pagehide", stash);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stash();
  });

  function remember() {
    clearTimeout(pending);
    if (!ready) return;
    const tabs = documents.filter(doc => doc.handle);
    for (const doc of tabs) doc.viewId ??= crypto.randomUUID();
    try {
      const tx = db.transaction("sessions", "readwrite");
      tx.onabort = () => report("sessionError");
      const store = tx.objectStore("sessions");
      if (!workspace.root && !tabs.length) {
        store.delete(key);
        return;
      }
      store.put({
        time: Date.now(), root: workspace.root, expanded: [...explorer.expanded],
        tabs: tabs.map(({ handle, format, source, reading, viewId }) => ({ handle, reading, viewId, encoding: format.encoding, eol: format.eol,
          guessed: format.guessed, modified: source?.lastModified, size: source?.size })),
        active: tabs.indexOf(getActive())
      }, key);
    } catch {
      report("sessionError");
    }
  }

  async function restore() {
    try {
      key = sessionStorage.paperPilotSession ??= crypto.randomUUID();
      db = await connect();
      const store = db.transaction("sessions", "readwrite").objectStore("sessions");
      const cursor = store.openCursor();
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        if (row.key !== key && Date.now() - row.value.time > 7 * 86400000) row.delete();
        row.continue();
      };
      const snapshot = await new Promise((resolve, reject) => {
        const request = store.get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      if (snapshot) {
        let selected, latest, failed = false;
        try {
          latest = JSON.parse(sessionStorage.getItem(fallback));
          sessionStorage.removeItem(fallback);
        } catch { /* Ignore stale session metadata. */ }
        async function permitted(handle) {
          const state = await handle.queryPermission({ mode: "read" });
          return state === "granted" || (state === "prompt" && await authorize(handle));
        }
        if (snapshot.root) {
          try {
            if (await permitted(snapshot.root)) await workspace.adoptDirectory(snapshot.root, snapshot.expanded);
            else failed = true;
          } catch { failed = true; }
        }
        for (const [i, tab] of snapshot.tabs.entries()) {
          try {
            const { handle } = tab;
            if (!await permitted(handle)) {
              failed = true;
              continue;
            }
            const file = await handle.getFile();
            const doc = await files.fileDocument(file, handle, await workspace.relativePath(handle), undefined, tab);
            if (doc) doc.viewId = tab.viewId ?? crypto.randomUUID();
            if (snapshot.active === i && latest?.id && latest.id === tab.viewId) tab.reading = latest.reading;
            if (doc && tab.reading && tab.modified === file.lastModified && tab.size === file.size) {
              doc.reading = tab.reading;
              const selection = tab.reading.selection;
              if (selection?.ranges.every(r => Math.max(r.anchor, r.head) <= doc.state.doc.length)) {
                doc.state = doc.state.update({ selection: EditorSelection.fromJSON(selection) }).state;
              }
            }
            if (snapshot.active === i) selected = doc;
          } catch { failed = true; }
        }
        if (documents.length) setActive(selected ?? documents.at(-1));
        if (failed) report("restoreError");
      }
      ready = true;
      if (snapshot?.tabs.some(tab => !tab.viewId)) remember();
    } catch {
      report("sessionError");
    }
  }

  return { restore, remember };
}
