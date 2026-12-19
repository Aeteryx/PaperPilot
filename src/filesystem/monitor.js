import { sameBytes } from "./file-save.js";

// Compare content even when an editor preserves the original modification time.
// Retain only a digest of the conflicting version, never another copy of the file.
export async function diskVersion(data) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", data))).join(".");
}

export async function checkDocument(doc, force = false) {
  const { handle, bytes } = doc;
  if (!handle) return false;
  let conflict = false, stamp, size, version;
  try {
    const file = await handle.getFile();
    stamp = file.lastModified;
    size = file.size;
    if (!force && doc.checkedAt === stamp && doc.checkedSize === size && doc.checkedBytes === bytes) return false;
    if (size > 50 * 1024 ** 2) {
      conflict = "externalChange";
      version = "large:" + size + ":" + stamp;
    } else {
      const data = new Uint8Array(await file.arrayBuffer());
      if (!sameBytes(bytes, data)) {
        conflict = "externalChange";
        version = await diskVersion(data);
      }
    }
  } catch (error) {
    conflict = error.name === "NotFoundError" ? "externalMissing" : "externalUnavailable";
    version = conflict;
    stamp = undefined;
  }
  if (doc.handle !== handle || doc.bytes !== bytes) return false;
  const changed = doc.diskVersion !== version || Boolean(doc.conflict) !== Boolean(conflict);
  if (changed) doc.acknowledged = undefined;
  Object.assign(doc, { checkedAt: stamp, checkedSize: size, checkedBytes: bytes, conflict, diskVersion: version });
  return changed;
}

export function monitorWorkspace({ workspace, documents, explorer, busy, changed, report, getActive, promptActive }) {
  let running = false, force = false, treeError = false;
  const blocked = () => busy() || document.hidden || document.querySelector("dialog[open]");
  async function poll() {
    if (running || blocked()) return;
    running = true;
    const verify = force;
    force = false;
    try {
      const current = getActive();
      if (current && await checkDocument(current, verify)) changed();
      if (!blocked() && current && current === getActive() && document.hasFocus() &&
          current.conflict && current.acknowledged !== current.diskVersion) {
        await promptActive(current);
      }
      let updated = false;
      for (const doc of [...documents]) {
        if (blocked() || force) break;
        if (doc !== current && await checkDocument(doc, verify)) updated = true;
      }
      if (updated) changed();
      if (workspace.root && !blocked() && !force) {
        await explorer.refresh(true);
        treeError = false;
      }
    } catch (error) {
      if (!treeError) report("folderError", error);
      treeError = true;
    } finally {
      running = false;
      if (force && !blocked()) queueMicrotask(poll);
    }
  }
  const resume = () => { force = true; poll(); };
  window.addEventListener("focus", resume);
  document.addEventListener("visibilitychange", resume);
  document.addEventListener("close", () => { if (force) poll(); }, true);
  setInterval(poll, 2000);
  return { resume, flush() { if (force) poll(); } };
}
