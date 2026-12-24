// Tab and tree nodes are rebuilt independently. Share the transition time so
// typing or refreshing the directory does not restart the pencil animation.
const states = new WeakMap();

export function updateFileIcon(icon, doc, modified, label) {
  const previous = doc && states.get(doc);
  const now = performance.now();
  const changed = previous && previous.modified !== modified;
  const since = changed ? now : previous?.since;
  if (doc && (!previous || changed)) states.set(doc, { modified, since });

  icon.classList.toggle("unsaved-file", modified);
  if (modified) icon.title = label;
  else icon.removeAttribute("title");

  const fading = since !== undefined && now - since < 150;
  if ((modified || fading) && !icon.firstChild) {
    icon.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round"><path d="M2 14l1-3.8 8.1-8.1a1.65 1.65 0 0 1 2.35 0l.45.45a1.65 1.65 0 0 1 0 2.35L5.8 13Z"/><path d="m9.7 3.5 2.8 2.8"/></svg>';
  }
  if (fading &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    icon.firstChild.animate({ opacity: modified ? [0, 1] : [1, 0] },
      { duration: 150, delay: since - now, easing: "ease-out" });
  }
}
