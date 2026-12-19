import { keymap } from "@codemirror/view";
import { redo } from "@codemirror/commands";

function indentFourSpaces(view) {
  const { state } = view;
  if (state.readOnly) return false;
  const starts = new Set();
  for (const range of state.selection.ranges) {
    const first = state.doc.lineAt(range.from).number;
    const last = state.doc.lineAt(range.empty ? range.to : range.to - 1).number;
    for (let number = first; number <= last; number++) starts.add(state.doc.line(number).from);
  }
  const changes = state.changes([...starts].map(from => ({ from, insert: "    " })));
  view.dispatch({ changes, selection: state.selection.map(changes, 1), userEvent: "input.indent" });
  return true;
}

export function editorShortcuts(save, saveAs) {
  return keymap.of([
    { key: "Mod-s", run: () => { save(); return true; } },
    { key: "Mod-Shift-s", run: () => { saveAs(); return true; } },
    { key: "Mod-y", run: redo },
    { key: "Tab", run: indentFourSpaces }
  ]);
}

export function bindGlobalShortcuts({ save, saveAs, open }) {
  document.addEventListener("keydown", event => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.defaultPrevented) return;
    const shortcut = { s: event.shiftKey ? saveAs : save, o: open };
    const handler = shortcut[event.key.toLowerCase()];
    if (handler) {
      event.preventDefault();
      if (!document.querySelector("dialog[open]")) handler();
    }
  });
}
