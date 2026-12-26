import { EditorView } from "@codemirror/view";
import { treeState } from "../preview/structure.js";
import { $ } from "../utils/dom.js";

// Keep a source position plus its offset from the top, not an absolute
// scrollTop. CodeMirror estimates the height of lines outside the viewport.
function editorAnchor(view) {
  const pane = view.scrollDOM;
  const top = pane.getBoundingClientRect().top;
  const block = view.lineBlockAtHeight(Math.max(0, top - view.documentTop));
  let pos = block.from;
  if (view.lineWrapping && block.height > view.defaultLineHeight * 1.5) {
    pos = view.posAtCoords({ x: view.contentDOM.getBoundingClientRect().left + 8, y: top + 2 }, false);
  }
  const y = view.coordsAtPos(pos)?.top ?? view.documentTop + block.top;
  return { pos, offset: y - top, left: pane.scrollLeft, start: pane.scrollTop === 0 };
}

const wideBlocks = "pre, .table-scroll";
function previewAnchor(pane) {
  const rect = pane.getBoundingClientRect();
  const state = { top: pane.scrollTop, left: pane.scrollLeft };
  if (state.top) {
    // Prefer the actual visible row, even inside long tables or nested lists.
    for (const dy of [2, 16, 34, 58]) {
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + dy);
      const node = hit?.closest("[data-source]");
      if (!node || !pane.contains(node)) continue;
      state.source = node.dataset.source;
      const bounds = node.getBoundingClientRect();
      state.offset = bounds.top - rect.top;
      // A long code block can span many screens. Its internal line heights
      // scale with the preview font, even when the block's origin is fixed.
      if (state.offset < 0 && bounds.height > rect.height && !node.matches("details")) {
        state.fraction = -state.offset / bounds.height;
      }
      break;
    }
  }
  state.horizontal = Array.from(pane.querySelectorAll(wideBlocks), el => el.scrollLeft);
  return state;
}

function positionPreview(pane, state) {
  const node = /^\d+$/.test(state.source) && pane.querySelector('[data-source="' + state.source + '"]');
  if (node) {
    const bounds = node.getBoundingClientRect();
    const offset = state.fraction ? -state.fraction * bounds.height : state.offset;
    pane.scrollTop += bounds.top - pane.getBoundingClientRect().top - offset;
  } else pane.scrollTop = state.top;
  pane.scrollLeft = state.left;
  if (state.horizontal?.some(Boolean)) {
    const blocks = pane.querySelectorAll(wideBlocks);
    state.horizontal.forEach((left, i) => { if (left) blocks[i]?.scrollTo(left, 0); });
  }
}

export function createReading(getDoc, getView, sync) {
  const preview = $("preview");
  let owner, frame = 0;
  function capturePreview(doc) {
    if (!doc || owner !== doc || !preview.clientHeight || preview.dataset.invalid) return;
    const state = doc.reading ??= {};
    state.preview = previewAnchor(preview);
    state.tree = treeState(preview);
  }
  function capture() {
    const doc = getDoc(), view = getView();
    if (!doc || !view) return;
    const state = doc.reading ??= {};
    if (!frame && view.scrollDOM.clientHeight) state.editor = editorAnchor(view);
    state.selection = view.state.selection.toJSON();
    capturePreview(doc);
  }
  function cancel() {
    cancelAnimationFrame(frame);
    frame = 0;
    sync.resume();
  }
  function beforeChange() {
    capture();
    cancel();
    sync.pause();
    owner = undefined;
  }
  function restoreEditor() {
    const doc = getDoc(), view = getView();
    if (!doc || !view || !view.scrollDOM.clientHeight) return cancel();
    const pane = view.scrollDOM;
    const saved = doc.reading?.editor;
    const pos = Math.min(saved?.pos ?? 0, view.state.doc.length);
    view.dispatch({ effects: EditorView.scrollIntoView(pos, { y: "start", yMargin: 0 }) });
    let passes = 0;
    function align() {
      if (doc !== getDoc()) return cancel();
      const coords = view.coordsAtPos(pos);
      if (!saved || saved.start) pane.scrollTop = 0;
      else if (coords) pane.scrollTop += coords.top - pane.getBoundingClientRect().top - saved.offset;
      pane.scrollLeft = saved?.left ?? 0;
      // A virtualized line may only get its real height on the next measurement.
      if (++passes < 4) frame = requestAnimationFrame(align);
      else cancel();
    }
    frame = requestAnimationFrame(align);
  }
  function restorePreview(doc) {
    if (doc !== getDoc()) return;
    owner = doc;
    const state = doc.reading?.preview;
    if (state && !preview.dataset.invalid) positionPreview(preview, state);
  }
  function reflow(change) {
    const doc = getDoc();
    if (!doc) return change();
    const shown = owner === doc;
    beforeChange();
    change();
    getView()?.requestMeasure();
    if (shown) restorePreview(doc);
    restoreEditor();
  }
  function replaceImage(slot, img) {
    // Compensate for images above the viewport without scanning all code
    // blocks on every load or treating this as a user scroll.
    const above = slot.getBoundingClientRect().bottom <= preview.getBoundingClientRect().top;
    const height = preview.scrollHeight, top = preview.scrollTop;
    slot.replaceWith(img);
    if (above) {
      if (!frame) sync.pause();
      preview.scrollTop = top + preview.scrollHeight - height;
      if (!frame) sync.resume();
    }
  }
  for (const event of ["wheel", "pointerdown", "keydown", "touchstart"]) {
    for (const pane of [$("edit"), preview]) {
      pane.addEventListener(event, () => { if (frame) cancel(); }, { capture: true, passive: true });
    }
  }
  return { capture, beforeChange, restoreEditor, capturePreview, restorePreview, reflow, replaceImage };
}
