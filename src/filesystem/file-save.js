import { encode } from "./encoding.js";
import { writeFile } from "./file-manager.js";

export const sameBytes = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);

export async function saveFile({ doc, documents, workspace, dialogs, as = false }) {
  if (!doc) return;
  const value = doc.state.doc.toString();
  const bytes = value === doc.original ? doc.bytes : encode(value, doc.format);
  let handle = doc.handle;
  if (handle && !as) {
    let current;
    try {
      current = await handle.getFile();
    } catch (error) {
      if (error.name !== "NotFoundError") throw error;
      if (!await dialogs.confirm("missing", doc.path || doc.name)) return;
      as = true;
    }
    while (current) {
      const seen = new Uint8Array(await current.arrayBuffer());
      if (sameBytes(doc.bytes, seen)) break;
      doc.conflict = "externalChange";
      if (!await dialogs.confirm("conflict", doc.path || doc.name)) {
        doc.checkedBytes = undefined;
        return;
      }
      // The external editor can save again while confirmation is open.
      current = await handle.getFile();
      if (sameBytes(seen, new Uint8Array(await current.arrayBuffer()))) break;
    }
  }
  if (as || !handle) {
    if (!window.showSaveFilePicker) {
      const url = URL.createObjectURL(new Blob([bytes]));
      const link = document.createElement("a");
      link.href = url;
      link.download = doc.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    handle = await showSaveFilePicker({ suggestedName: doc.name });
    if (doc.handle && await doc.handle.isSameEntry(handle)) {
      if (doc.conflict) throw new Error("differentCopy");
      return saveFile({ doc, documents, workspace, dialogs });
    }
    for (const other of documents) {
      if (other !== doc && other.handle && await other.handle.isSameEntry(handle)) throw new Error("exists");
    }
  }
  await writeFile(handle, bytes);
  doc.conflict = false;
  doc.diskVersion = doc.acknowledged = undefined;
  doc.handle = handle;
  doc.name = handle.name;
  doc.bytes = bytes;
  doc.checkedBytes = undefined;
  doc.original = value;
  const newlineCount = (value.match(/\n/g) ?? []).length;
  doc.format.endings = doc.format.endings.slice(0, newlineCount);
  doc.path = await workspace.relativePath(handle);
  return true;
}

