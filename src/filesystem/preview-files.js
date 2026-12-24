export function relativeTarget(current, raw) {
  if (!current || !raw) throw new Error("workspaceLink");
  const parts = current.split("/");
  parts.pop();
  let path;
  try { path = decodeURIComponent(raw); } catch { throw new Error("workspaceLink"); }
  if (/^[\\/]|[\\:\0-\x1f]/.test(path)) throw new Error("workspaceLink");
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!parts.length) throw new Error("workspaceLink");
      parts.pop();
    } else parts.push(part);
  }
  if (!parts.length) throw new Error("workspaceLink");
  return parts;
}

export async function previewFile(root, current, raw) {
  if (!root) throw new Error("workspaceLink");
  const parts = relativeTarget(current, raw);
  let dir = root;
  for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part);
  const handle = await dir.getFileHandle(parts.at(-1));
  if (!await root.resolve(handle)) throw new Error("workspaceLink");
  return { handle, path: parts.join("/") };
}

// Only locally selected raster images. Never pass a URL from Markdown to an image element.
export async function localImage(root, current, raw) {
  if (!/\.(?:png|jpe?g|gif|webp|avif|bmp)$/i.test(raw)) return;
  const { handle } = await previewFile(root, current, raw);
  const file = await handle.getFile();
  if (file.size > 50 * 1024 ** 2 || !/^image\/(?:png|jpeg|gif|webp|avif|bmp)$/.test(file.type)) return;
  return file;
}
