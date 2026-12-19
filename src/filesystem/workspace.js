export function createWorkspace({ documents, fileDocument, action, onDirectoryChange }) {
  let root;

  async function relativePath(handle) {
    return (await root?.resolve(handle))?.join("/");
  }

  const selectFolder = action(async () => {
    if (!window.showDirectoryPicker) throw new Error("unsupported");
    const directory = await showDirectoryPicker({ mode: "readwrite" });
    await adoptDirectory(directory);
  }, "folder");

  async function adoptDirectory(directory, expanded) {
    const paths = await Promise.all(documents.map(doc => doc.handle ? directory.resolve(doc.handle) : null));
    root = directory;
    documents.forEach((doc, index) => { doc.path = paths[index]?.join("/"); });
    await onDirectoryChange(expanded);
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
      const entries = [...event.dataTransfer.items].filter(item => item.kind === "file").map(item =>
        [item.getAsFileSystemHandle?.(), item.getAsFile()]
      );
      action(async () => {
        for (const [pending, file] of entries) {
          const handle = await pending;
          if (handle?.kind === "directory") await adoptDirectory(handle);
          else if (handle) await fileDocument(await handle.getFile(), handle, await relativePath(handle));
          else if (file) await fileDocument(file);
        }
      })();
    });
  }

  return { get root() { return root; }, relativePath, selectFolder, adoptDirectory, openFiles, bindDrop };
}
