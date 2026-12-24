import { markdownHints } from "./markdown-hints.js";
import { basicSetup, EditorView } from "codemirror";
import { Compartment, EditorState } from "@codemirror/state";
import { fileType, modes } from "./languages.js";
import { $ } from "../utils/dom.js";

export const dirty = doc => doc.state.doc.toString() !== doc.original;

export function createEditor({ shortcuts, getTheme, onUpdate, t }) {
  const appearance = new Compartment();
  const language = new Compartment();
  let editor;
  const hints = markdownHints(t);
  function extensions(doc) {
    const mode = fileType(doc.name);
    const lang = modes[mode]?.[1]() ?? [];
    return mode === "md" ? [lang, hints, localStorage.wrapMarkdown === "false" ? [] : EditorView.lineWrapping] : lang;
  }
  function toggleWrap(doc) {
    localStorage.wrapMarkdown = String(localStorage.wrapMarkdown === "false");
    syncLanguage(doc);
    $("wrapMarkdown")?.setAttribute("aria-pressed", localStorage.wrapMarkdown);
  }

  function createState(doc) {
    doc.liveEndings = doc.format.endings;
    return EditorState.create({
      doc: doc.original,
      extensions: [
        basicSetup,
        language.of(extensions(doc)),
        appearance.of(getTheme()),
        shortcuts,
        EditorView.updateListener.of(update => {
          if (update.docChanged) {
            // Track existing line separators across insertions and deletions.
            const old = update.startState.doc;
            const next = update.state.doc;
            if (next.toString() === doc.original) doc.liveEndings = doc.format.endings;
            else if (next.lines !== 1 || old.lines !== 1) {
              let result = [], cursor = 0;
              update.changes.iterChanges((from, to, _a, _b, inserted) => {
                const start = old.lineAt(from).number - 1;
                const end = old.lineAt(to).number - 1;
                for (let i = cursor; i < start; i++) result.push(doc.liveEndings[i]);
                for (let i = 0; i < inserted.lines - 1; i++) {
                  result.push(start + i < end ? doc.liveEndings[start + i] : doc.format.eol);
                }
                cursor = end;
              });
              doc.liveEndings = result.concat(doc.liveEndings.slice(cursor));
            }
          }
          doc.state = update.state;
          onUpdate(doc, update);
        })
      ]
    });
  }

  function mount(doc) {
    if (!doc) {
      editor?.destroy();
      editor = undefined;
    } else if (editor) {
      editor.setState(doc.state);
      refreshAppearance();
    } else {
      editor = new EditorView({ state: doc.state, parent: $("edit") });
    }
  }

  function refreshAppearance() {
    editor?.dispatch({ effects: appearance.reconfigure(getTheme()) });
  }

  function syncLanguage(doc) {
    if (doc) editor?.dispatch({ effects: language.reconfigure(extensions(doc)) });
  }

  return { toggleWrap, get view() { return editor; }, createState, mount, refreshAppearance, syncLanguage };
}
