// Monotone piecewise mapping. The first and last scroll positions always match.
export function interpolate(points, x, axis = 0) {
  let lo = 0, hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid][axis] <= x) lo = mid;
    else hi = mid;
  }
  const a = points[lo], b = points[hi], other = 1 - axis;
  const ratio = Math.max(0, Math.min(1, (x - a[axis]) / (b[axis] - a[axis])));
  return a[other] + ratio * (b[other] - a[other]);
}

export function createScrollSync(preview, toggle, t) {
  let doc, type, content, view, scroller, enabled, ready, frame, points, dimensions;
  let leader = 0, zoomFrame = 0;
  // CodeMirror refines off-screen line heights after a large programmatic
  // jump. Its scroll correction must not move the preview that initiated it.
  let measuring = 0;
  function endMeasure() {
    cancelAnimationFrame(measuring);
    measuring = 0;
  }
  const last = [0, 0];
  const panes = () => [scroller, preview];
  const visible = () => scroller && scroller.clientHeight && preview.clientHeight;
  function anchors(limits) {
    const result = [[0, 0]];
    const origin = preview.getBoundingClientRect().top - preview.scrollTop;
    const source = view.state.doc;
    const inset = view.documentTop - scroller.getBoundingClientRect().top + scroller.scrollTop;
    // Use a common reading line just below the top of each pane.
    const margin = Math.min(72, preview.clientHeight / 5, scroller.clientHeight / 5);
    for (const node of preview.querySelectorAll('[data-source]')) {
      if (!node.getClientRects().length) continue;
      const offset = Number(node.dataset.source);
      if (!Number.isInteger(offset) || offset < 0 || offset > source.length) continue;
      const x = view.lineBlockAt(offset).top + inset - margin;
      const y = node.getBoundingClientRect().top - origin - margin;
      const prev = result.at(-1);
      if (x >= limits[0] || y >= limits[1]) break;
      if (node.tagName === "DETAILS" && !node.open && node.dataset.end) {
        const end = view.lineBlockAt(Number(node.dataset.end)).top + inset - margin;
        if (x > prev[0] && y > prev[1] && end > x + 1 && end < limits[0] && y + 0.1 < limits[1]) {
          result.push([x, y], [end, y + 0.1]);
          continue;
        }
      }
      if (x > prev[0] && y > prev[1]) result.push([x, y]);
    }
    result.push(limits);
    return result;
  }
  function follow() {
    frame = 0;
    if (!ready || !visible() || !enabled) return;
    const nodes = panes();
    const limits = nodes.map(el => el.scrollHeight - el.clientHeight);
    if (Math.min(...limits) <= 0) return;
    const size = [...limits, ...nodes.map(el => el.clientWidth)].join('/');
    if (!points || dimensions !== size) {
      points = anchors(limits);
      dimensions = size;
    }
    const dest = nodes[1 - leader];
    const next = interpolate(points, nodes[leader].scrollTop, leader);
    if (Math.abs(dest.scrollTop - next) < 0.5) return;
    if (leader === 1 && !measuring) {
      measuring = requestAnimationFrame(() => {
        points = null;
        queue();
        measuring = requestAnimationFrame(endMeasure);
      });
    }
    dest.scrollTop = next;
    last[1 - leader] = dest.scrollTop;
  }
  function queue() {
    if (enabled && ready && !zoomFrame && !frame) frame = requestAnimationFrame(follow);
  }
  function invalidate() { points = null; queue(); }
  // Reflow, browser scroll anchoring and CodeMirror measurement can each
  // generate scroll events. Keep both panes independent during those frames.
  function finishZoom() {
    if (!zoomFrame) return;
    cancelAnimationFrame(zoomFrame);
    zoomFrame = 0;
    panes().forEach((el, i) => last[i] = el?.scrollTop ?? 0);
    points = null;
  }
  function zoom(pane) {
    endMeasure();
    if (pane !== preview) view?.requestMeasure();
    points = null;
    if (!scroller || toggle.hidden || !enabled) return;
    cancelAnimationFrame(frame);
    frame = 0;
    cancelAnimationFrame(zoomFrame);
    zoomFrame = requestAnimationFrame(() => {
      zoomFrame = requestAnimationFrame(finishZoom);
    });
  }
  function scroll(event) {
    const index = event.target === preview ? 1 : 0;
    const y = event.target.scrollTop;
    if (y === last[index]) return;
    last[index] = y;
    if (zoomFrame || !ready || !visible()) return;
    if (measuring && index === 0 && leader === 1) {
      invalidate();
      return;
    }
    leader = index;
    queue();
  }
  const resize = new ResizeObserver(invalidate);
  resize.observe(preview);
  preview.addEventListener("scroll", scroll);
  preview.addEventListener("toggle", invalidate, true);
  preview.addEventListener("load", invalidate, true);
  new MutationObserver(invalidate).observe(preview, { childList: true, subtree: true });
  // A real gesture may start immediately after pressing a zoom button.
  for (const pane of [preview, document.getElementById("edit")]) {
    for (const event of ["wheel", "pointerdown", "keydown"]) {
      pane.addEventListener(event, () => { endMeasure(); finishZoom(); }, { capture: true, passive: true });
    }
  }
  function labels() {
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.title = t(enabled ? "syncOff" : "syncOn");
    toggle.setAttribute("aria-label", toggle.title);
  }
  toggle.onclick = () => {
    finishZoom();
    enabled = !enabled;
    localStorage.setItem("scrollSync." + type, String(enabled));
    labels();
    invalidate();
  };
  function prepare(next, format, editor, split) {
    endMeasure();
    finishZoom();
    if (doc === next && view && view.state.doc !== content) leader = 0;
    content = editor?.state.doc;
    ready = false;
    cancelAnimationFrame(frame);
    frame = 0;
    if (doc !== next || type !== format || editor !== view) {
      doc = next;
      type = format;
      leader = 0;
      if (scroller) {
        scroller.removeEventListener("scroll", scroll);
        resize.unobserve(scroller);
      }
      view = editor;
      scroller = view?.scrollDOM;
      if (scroller) {
        scroller.addEventListener("scroll", scroll);
        resize.observe(scroller);
      }
    }
    const saved = localStorage.getItem("scrollSync." + type);
    enabled = saved === null ? type !== "svg" : saved === "true";
    toggle.hidden = !format || !split;
    labels();
  }
  function rendered(valid, jump) {
    ready = valid && !toggle.hidden;
    toggle.disabled = !valid;
    if (!ready) return;
    if (jump) { finishZoom(); leader = 1; }
    panes().forEach((el, i) => last[i] = el.scrollTop);
    invalidate();
  }
  return { prepare, rendered, invalidate, zoom };
}
