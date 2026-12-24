import { Decoration, ViewPlugin, hoverTooltip } from "@codemirror/view";
import { StateEffect, StateField } from "@codemirror/state";
import { lexMarkdown, fold, slug } from "../preview/markdown-parser.js";

const dismiss = StateEffect.define();
const ignored = StateField.define({
  create: () => new Set(),
  update(value, tr) {
    if (tr.docChanged) return new Set();
    const effect = tr.effects.find(e => e.is(dismiss));
    return effect ? new Set([...value, effect.value]) : value;
  }
});

// Marked strips indentation and quote prefixes from child tokens. Keep a map
// back to the original string so a fix only edits the actual two delimiters.
function locate(text, raw, cursor, map) {
  if (text.startsWith(raw, cursor) || !raw.includes("\n")) {
    const from = text.indexOf(raw, cursor);
    if (from < 0) return;
    return { end: from + raw.length, at: i => map(from + i) };
  }
  const lines = [];
  let offset = 0;
  for (const part of raw.split("\n")) {
    const start = text.indexOf(part, cursor);
    if (start < 0) return;
    lines.push([offset, start]);
    cursor = start + part.length + 1;
    offset += part.length + 1;
  }
  return { end: cursor - 1, at(i) {
    let lo = 0, hi = lines.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (lines[mid][0] <= i) lo = mid;
      else hi = mid;
    }
    return map(lines[lo][1] + i - lines[lo][0]);
  } };
}

// A pipe preceded by an odd number of backslashes belongs to its cell.
function columns(line) {
  const parts = [];
  let cell = "", escaped = false;
  for (const ch of line.trim()) {
    if (ch === "|" && !escaped) {
      parts.push(cell.trim());
      cell = "";
    } else cell += ch;
    escaped = ch === "\\" && !escaped;
  }
  parts.push(cell.trim());
  if (!parts[0]) parts.shift();
  if (!parts.at(-1)) parts.pop();
  return parts;
}

function tableSeparator(raw, at, hints) {
  let offset = 0, previous;
  for (const line of raw.split("\n")) {
    if (previous?.includes("|") && line.includes("|") && line.includes("-")) {
      const cells = columns(line);
      if (cells.some(c => /^:?-+:?$/.test(c)) &&
          (cells.some(c => !/^:?-+:?$/.test(c)) || cells.length !== columns(previous).length)) {
        hints.push({from: at(offset), to: at(offset + line.length - 1) + 1, key: "separatorHint"});
      }
    }
    previous = line;
    offset += line.length + 1;
  }
}

export function markdownDiagnostics(source) {
  if (!/[~|\x60\[]|https?:\/\//i.test(source)) return [];
  const { tokens } = lexMarkdown(source);
  const hints = [];
  const headings = new Set(), anchors = new Set(), references = [];
  function plain(children) {
    return children.map(t => t.tokens ? plain(t.tokens) : t.type === "html" ? "" : t.text ?? "").join("");
  }
  function table(token, at) {
    let start = 0;
    function row(cells, body) {
      const end = token.raw.indexOf("\n", start);
      const line = token.raw.slice(start, end < 0 ? undefined : end);
      if (body && line.trim() && !line.includes("|")) {
        const from = at(start);
        hints.push({ from, to: from + 1, key: "tableHint" });
      }
      if (body && line.includes("|") && columns(line).length > token.header.length) {
        hints.push({ from: at(start), to: at(start + line.length - 1) + 1, key: "extraCellHint" });
      }
      if (/[~\x60\[]/.test(line) || /https?:\/\//i.test(line)) {
        // Marked removes the escape in \| before parsing each cell.
        const positions = [];
        let text = "";
        for (let i = 0; i < line.length; i++) {
          if (line[i] === "\\" && line[i + 1] === "|") continue;
          positions.push(start + i);
          text += line[i];
        }
        let cursor = 0;
        for (const cell of cells) {
          if (!cell.text) continue;
          const index = text.indexOf(cell.text, cursor);
          if (index < 0) continue;
          visit(cell.tokens, cell.text, i => at(positions[index + i]));
          cursor = index + cell.text.length;
        }
      }
      start = end + 1;
    }
    row(token.header, false);
    start = token.raw.indexOf("\n", start) + 1;
    for (const cells of token.rows) row(cells, true);
  }
  function visit(children, text, map) {
    let cursor = 0;
    for (const token of children) {
      const { raw, type } = token;
      if (!raw) continue;
      const loc = locate(text, raw, cursor, map);
      if (!loc) continue;
      cursor = loc.end;
      const { at } = loc;
      if (type === "code") {
        const open = /^ {0,3}(\x60{3,}|~{3,})/.exec(raw);
        if (open) {
          const marker = open[1];
          const close = /\n {0,3}(\x60+|~+)[ \t]*\n*$/.exec(raw);
          if (!close || !close[1].startsWith(marker)) {
            const from = at(open[0].length - marker.length);
            hints.push({ from, to: from + marker.length, key: "fenceHint" });
          }
        }
        continue;
      }
      if (type === "heading") {
        const title = fold(plain(token.tokens));
        headings.add(title);
        const base = slug(title) || "section";
        let key = base;
        for (let n = 1; anchors.has(key); n++) key = base + "-" + n;
        anchors.add(key);
      }
      if (type === "link" && token.href.startsWith("#") && token.href.length > 1) {
        let target = token.href.slice(1);
        try { target = decodeURIComponent(target); } catch { /* Report the unresolved name below. */ }
        references.push({from: at(0), to: at(raw.length - 1) + 1, target: fold(target)});
      }
      if (type === "paragraph" && raw.includes("|")) tableSeparator(raw, at, hints);
      // Valid code spans, escapes and fenced blocks have distinct Marked tokens.
      if (type === "text" && !token.tokens && !token.invalidUrlLength && !token.escaped) {
        for (const match of raw.matchAll(/\x60+/g)) {
          const from = at(match.index);
          hints.push({from, to: from + match[0].length, key: "inlineHint"});
        }
      }
      if (type === "table") {
        table(token, at);
        continue;
      }
      if (token.invalidUrlLength || (type === "del" && !raw.startsWith("~~"))) {
        // Marked can merge trailing prose into the same text token.
        const from = at(0), to = at((token.invalidUrlLength ?? raw.length) - 1) + 1;
        if (token.invalidUrlLength || (source[from] === "~" && source[to - 1] === "~")) {
          hints.push({ from, to, key: token.brokenLink ? "brokenHint" : token.invalidUrlLength ? "urlHint" : "tildeHint" });
        }
      }
      const nested = token.items ?? token.tokens;
      if (nested && type !== "image") {
        visit(nested, raw, at);
      }
    }
  }
  visit(tokens, source, i => i);
  for (const {from, to, target} of references) {
    if (!headings.has(target) && !anchors.has(target) && !anchors.has(slug(target))) {
      hints.push({from, to, key: "anchorHint"});
    }
  }
  return hints;
}

export function tildeRanges(text) {
  return markdownDiagnostics(text).filter(h => h.key === "tildeHint").map(h => [h.from, h.to]);
}

function inspect(view, hints) {
  const { state, viewport } = view;
  return hints.filter(h => !state.field(ignored).has(h.from) &&
    h.to > viewport.from && h.from < viewport.to);
}

export function markdownHints(t) {
  const ready = StateEffect.define();
  const mark = Decoration.mark({ class: "cm-md-hint" });
  const plugin = ViewPlugin.fromClass(class {
    constructor(view) {
      this.hints = [];
      this.decorations = Decoration.none;
      this.schedule(view);
    }
    schedule(view) {
      clearTimeout(this.timer);
      this.all = [];
      this.refresh(view);
      const doc = view.state.doc;
      this.timer = setTimeout(() => {
        if (view.state.doc !== doc) return;
        this.all = markdownDiagnostics(doc.toString());
        view.dispatch({ effects: ready.of(null) });
      }, 160);
    }
    destroy() { clearTimeout(this.timer); }
    refresh(view) {
      this.hints = inspect(view, this.all);
      this.decorations = Decoration.set(this.hints.map(h => mark.range(h.from, h.to)), true);
    }
    update(u) {
      if (u.docChanged) this.schedule(u.view);
      else if (u.viewportChanged || u.startState.field(ignored) !== u.state.field(ignored) ||
          u.transactions.some(tr => tr.effects.some(e => e.is(ready)))) this.refresh(u.view);
    }
  }, { decorations: v => v.decorations });
  return [ignored, plugin, hoverTooltip((view, pos) => {
    const hint = view.plugin(plugin)?.hints.find(h => h.from <= pos && h.to >= pos);
    if (!hint) return null;
    const { from, to, key } = hint;
    const original = view.state.doc;
    return { pos: from, end: to, above: true, create() {
      const dom = document.createElement("div");
      dom.className = "cm-md-help";
      dom.textContent = t(key);
      dom.append(document.createElement("br"));
      function option(label, transaction) {
        const button = document.createElement("button");
        button.textContent = t(label);
        button.onclick = () => {
          if (view.state.doc !== original || !view.plugin(plugin)?.hints.includes(hint)) return;
          view.dispatch(transaction);
          dom.hidden = true;
          view.focus();
        };
        dom.append(button);
      }
      if (key === "inlineHint") {
        const ticks = original.sliceString(from, to);
        const line = original.lineAt(to);
        const end = view.state.selection.main.head;
        const pos = end > to && end <= line.to ? end : line.to;
        option("closeInline", { changes: { from: pos, insert: ticks } });
        option("escapeInline", { changes: { from, to, insert: ticks.split("").map(c => "\\" + c).join("") } });
      } else if (key === "tildeHint") {
        for (const [label, insert] of [["escapeTilde", "\\~"], ["wideTilde", "～"]]) {
          option(label, { changes: [from, to - 1].map(start => ({ from: start, to: start + 1, insert })) });
        }
      } else if (key === "tableHint") option("blankBefore", { changes: { from, insert: "\n" } });
      option("dismissHint", { effects: dismiss.of(from) });
      return { dom };
    } };
  }, { hoverTime: 300, hideOnChange: true })];
}
