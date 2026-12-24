import { EditorSelection } from "@codemirror/state";

function selectedLines(state, range) {
  const first = state.doc.lineAt(range.from);
  const last = state.doc.lineAt(range.empty ? range.to : range.to - 1);
  return Array.from({ length: last.number - first.number + 1 }, (_, index) =>
    state.doc.line(first.number + index));
}

export function lineTool(view, prefix, existing, ordered = false) {
  const { state } = view;
  const lines = new Map();
  for (const range of state.selection.ranges) {
    selectedLines(state, range).forEach((line, index) => {
      if (!lines.has(line.number)) lines.set(line.number, { line, marker: ordered ? `${index + 1}. ` : prefix });
    });
  }
  const eligible = [...lines.values()].filter(({ line }) => line.text.trim() || lines.size === 1);
  const remove = eligible.every(({ line, marker }) => ordered
    ? /^\d+\.\s/.test(line.text.trimStart())
    : line.text.trimStart().match(existing)?.[0] === marker);
  const edits = eligible.map(({ line, marker }) => {
    const leading = line.text.match(/^\s*/)[0].length;
    const from = line.from + leading;
    const old = line.text.slice(leading).match(existing)?.[0] ?? "";
    return { from, to: from + old.length, insert: remove ? "" : marker };
  }).sort((left, right) => left.from - right.from);
  if (edits.length) view.dispatch({ changes: edits, userEvent: "input" });
  view.focus();
}

export function wrapTool(view, before, after, placeholder = "") {
  const { state } = view;
  const edits = state.changeByRange(range => {
    const selected = state.sliceDoc(range.from, range.to);
    const value = selected || placeholder;
    const left = range.from - before.length;
    const right = range.to + after.length;
    if (selected && left >= 0 && right <= state.doc.length &&
        state.sliceDoc(left, range.from) === before && state.sliceDoc(range.to, right) === after) {
      return {
        changes: { from: left, to: right, insert: selected },
        range: EditorSelection.range(left, left + selected.length)
      };
    }
    const start = range.from + before.length;
    return {
      changes: { from: range.from, to: range.to, insert: before + value + after },
      range: EditorSelection.range(start, start + value.length)
    };
  });
  view.dispatch({ ...edits, userEvent: "input" });
  view.focus();
}

export function blockTool(view, open, close = "") {
  const { state } = view;
  if (!close) {
    const end = state.doc.lineAt(state.selection.main.to);
    view.dispatch({ changes: { from: end.to, insert: open }, selection: { anchor: end.to + open.length }, userEvent: "input" });
    view.focus();
    return;
  }
  const edits = state.changeByRange(range => {
    const selected = state.sliceDoc(range.from, range.to);
    const start = state.doc.lineAt(range.from);
    const end = state.doc.lineAt(range.to);
    const before = range.from === start.from ? "" : "\n";
    const after = range.to === end.to ? "" : "\n";
    const insert = before + open + selected + close + after;
    const caret = range.from + before.length + open.length;
    return {
      changes: { from: range.from, to: range.to, insert },
      range: EditorSelection.range(caret, caret + selected.length)
    };
  });
  view.dispatch({ ...edits, userEvent: "input" });
  view.focus();
}

export function insertTable(view) {
  const { doc, selection } = view.state;
  const end = doc.lineAt(selection.main.to);
  const before = end.text.trim() ? "\n\n" :
    end.number > 1 && doc.line(end.number - 1).text.trim() ? "\n" : "";
  const after = end.number < doc.lines ? "\n" : "\n\n";
  const insert = before + "| A | B |\n| --- | --- |\n|  |  |" + after;
  view.dispatch({ changes: { from: end.to, insert }, selection: { anchor: end.to + insert.length }, userEvent: "input" });
  view.focus();
}
