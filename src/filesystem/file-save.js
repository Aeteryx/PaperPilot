import { encode, decode, maxFileBytes } from "./encoding.js";
import { writeFile } from "./file-manager.js";

export const sameBytes = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);

export async function saveFile({ doc, documents, workspace, dialogs, as = false, target, copyOnly = false }) {
  if (!doc) return;
  const value = doc.state.doc.toString();
  const format = { ...doc.format, ...target, endings: doc.liveEndings ?? doc.format?.endings };
  const bytes = !target && value === doc.original ? doc.bytes : encode(value, format);
  if (bytes?.length > maxFileBytes) throw new Error("saveTooLarge");
  let expected;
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
      expected = seen;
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
      if (doc.conflict || copyOnly) throw new Error("differentCopy");
      return saveFile({ doc, documents, workspace, dialogs, target });
    }
    for (const other of documents) {
      if (other !== doc && other.handle && await other.handle.isSameEntry(handle)) throw new Error("exists");
    }
  }
  const read = async () => new Uint8Array(await (await handle.getFile()).arrayBuffer());
  expected ??= await read();
  await writeFile(handle, bytes, async () => {
    if (!sameBytes(expected, await read())) throw new Error("externalChange");
  });
  const source = await handle.getFile();
  if (!sameBytes(bytes, new Uint8Array(await source.arrayBuffer()))) throw new Error("verifyFailed");
  const saved = decode(bytes, format.encoding);
  saved.eol = format.eol;
  doc.source = source;
  doc.conflict = false;
  doc.diskVersion = doc.acknowledged = undefined;
  doc.handle = handle;
  doc.name = handle.name;
  doc.bytes = bytes;
  doc.checkedBytes = undefined;
  doc.original = value;
  doc.format = saved;
  if (doc.state.doc.toString() === value) doc.liveEndings = saved.endings;
  doc.path = await workspace.relativePath(handle);
  return true;
}

