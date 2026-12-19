import { decode, decodeForOpen, encode, maxFileBytes } from "./encoding.js";

async function available(directory, name) {
  for (const lookup of ["getFileHandle", "getDirectoryHandle"]) {
    try {
      await directory[lookup](name);
      return false;
    } catch (error) {
      if (error.name === "TypeMismatchError") return false;
      if (error.name !== "NotFoundError") throw error;
    }
  }
  return true;
}

export async function writeFile(handle, data, beforeCommit) {
  const writer = await handle.createWritable();
  try {
    await writer.write(data);
    if (beforeCommit) await beforeCommit();
    await writer.close();
  } catch (error) {
    await writer.abort().catch(() => {});
    throw error;
  }
}

async function copyEntry(source, target, name) {
  if (source.kind === "file") {
    await writeFile(await target.getFileHandle(name, { create: true }), await source.getFile());
    return;
  }
  const directory = await target.getDirectoryHandle(name, { create: true });
  for await (const child of source.values()) await copyEntry(child, directory, child.name);
}

async function moveEntry(source, parent, target, name) {
  if (!await available(target, name)) throw new Error("exists");
  if (source.kind === "directory" && await source.resolve(target) !== null) throw new Error("unsafeMove");
  try {
    await copyEntry(source, target, name);
  } catch (error) {
    await target.removeEntry(name, { recursive: true }).catch(() => {});
    throw error;
  }
  await parent.removeEntry(source.name, { recursive: source.kind === "directory" });
  return source.kind === "file" ? target.getFileHandle(name) : target.getDirectoryHandle(name);
}


function complexDocument(text) {
  let start = 0;
  let lines = 0;
  for (let end = text.indexOf("\n"); end !== -1; end = text.indexOf("\n", start)) {
    if (end - start >= 100000 || ++lines >= 150000) return true;
    start = end + 1;
  }
  return text.length - start >= 100000;
}

export function createFileManager({ documents, workspace, selection, t, dialogs, createEditorState, setActive, requestNewFile, onEntriesChanged, onCreated }) {
  async function fileDocument(file, handle, path, newFormat, restored) {
    const size = (file.size / 1024 ** 2).toFixed(1) + " MiB";
    try {
      return await loadDocument(file, handle, path, newFormat, restored, size);
    } catch (error) {
      error.context = { path: path || file.name, operation: "openFailed", status: size };
      throw error;
    }
  }

  async function loadDocument(file, handle, path, newFormat, restored, size) {
    const existing = handle && (await Promise.all(documents.map(async doc =>
      doc.handle && await doc.handle.isSameEntry(handle) ? doc : null
    ))).find(Boolean);
    if (existing) {
      setActive(existing);
      return;
    }
    if (file.size > maxFileBytes) throw new Error("tooLarge");
    if (file.size >= 5 * 1024 ** 2 && !await dialogs.confirm("large", path || file.name, size)) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    let format = newFormat;
    if (!format) {
      const sameVersion = restored?.modified === file.lastModified && restored?.size === file.size;
      if (restored?.encoding && !restored.guessed && (sameVersion || restored.modified === undefined)) {
        try {
          format = decode(bytes, restored.encoding);
          // Sessions before 3.4 did not store disk metadata.
          if (!sameVersion && restored.encoding !== "utf-8") format.guessed = true;
        } catch { /* Retry detection when the remembered encoding no longer fits. */ }
      }
      format ??= await decodeForOpen(bytes, undefined, (suggested, failed, preview) =>
        dialogs.chooseEncoding(path || file.name, suggested, failed, preview));
      if (!format) return;
    }
    if (restored && !format.endings.length) format.eol = restored.eol;
    if (file.size < 5 * 1024 ** 2 && complexDocument(format.text) && !await dialogs.confirm("large", path || file.name, size)) return;
    const doc = { name: file.name, path, handle, source: file, bytes, format, original: format.text };
    doc.state = createEditorState(doc);
    documents.push(doc);
    if (!restored) setActive(doc);
    return doc;
  }

  async function manage(operation) {
    if (!selection.current) throw new Error("select");
    const { handle, parent, key } = selection.current;
    if (operation === "remove") {
      if (!await dialogs.confirm("removeConfirm", key)) return;
      await parent.removeEntry(handle.name, { recursive: handle.kind === "directory" });
      selection.current = undefined;
    } else {
      let target = parent;
      let targetPath = key.split("/").slice(0, -1).join("/");
      let name = handle.name;
      if (operation === "rename") {
        name = prompt(t("name"), name);
        if (!name || name === handle.name) return;
        checkName(name);
      } else {
        const path = prompt(t("destination"));
        if (path === null) return;
        targetPath = path.split("/").filter(Boolean).join("/");
        target = workspace.root;
        for (const part of targetPath.split("/").filter(Boolean)) target = await target.getDirectoryHandle(part);
        if (await parent.isSameEntry(target)) return;
      }
      const moved = await moveEntry(handle, parent, target, name);
      const newKey = [targetPath, name].filter(Boolean).join("/");
      for (const doc of documents) {
        if (doc.path === key || doc.path?.startsWith(key + "/")) {
          const suffix = doc.path.slice(key.length);
          doc.path = newKey + suffix;
          if (!suffix) {
            doc.handle = moved;
            doc.name = name;
          } else {
            const parts = suffix.slice(1).split("/");
            const filename = parts.pop();
            let directory = moved;
            for (const part of parts) directory = await directory.getDirectoryHandle(part);
            doc.handle = await directory.getFileHandle(filename);
          }
        }
      }
      selection.current = { handle: moved, parent: target, key: newKey };
    }
    await onEntriesChanged();
  }

  function checkName(name) {
    if (!name || name === "." || name === ".." || /[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(name)) throw new Error("invalidName");
  }

  function directoryContext() {
    if (!selection.current) return { directory: workspace.root, path: "" };
    if (selection.current.handle.kind === "directory") return { directory: selection.current.handle, path: selection.current.key };
    return { directory: selection.current.parent, path: selection.current.key.split("/").slice(0, -1).join("/") };
  }

  async function createEntry(folder, previous) {
    const { directory, path } = directoryContext();
    if (folder && !directory) throw new Error("select");
    const choice = folder ? { name: prompt(t("name"), previous?.name || "") } : await requestNewFile(previous);
    if (!choice?.name) return;
    const { name, format } = choice;
    try {
      checkName(name);
      if (directory && !await available(directory, name)) throw new Error("exists");
    } catch (error) {
      if (!["exists", "invalidName"].includes(error.message)) throw error;
      const result = await dialogs.failure(error, { operation: "createFailed",
        path: [path, name].filter(Boolean).join("/"), choices: ["cancel", "changeName"] });
      if (result === "changeName") return createEntry(folder, choice);
      return;
    }
    if (folder) {
      await directory.getDirectoryHandle(name, { create: true });
    } else {
      const bytes = encode("", format);
      if (directory) {
        const handle = await directory.getFileHandle(name, { create: true });
        if (bytes.length) await writeFile(handle, bytes);
        await fileDocument(await handle.getFile(), handle, [path, name].filter(Boolean).join("/"), format);
      } else {
        await fileDocument(new File([bytes], name), undefined, undefined, format);
      }
    }
    await onCreated(path);
  }

  return { fileDocument, manage, createEntry };
}

