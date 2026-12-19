import { basicSetup, EditorView } from "codemirror";
import { Compartment, EditorState } from "@codemirror/state";
import { fileType, modes } from "./languages.js";
import { $ } from "../utils/dom.js";

export const dirty = doc => doc.state.doc.toString() !== doc.original;

export function createEditor({ shortcuts, getTheme, onUpdate }) {
  const appearance = new Compartment();
  const language = new Compartment();
  let editor;

  function createState(doc) {
    return EditorState.create({
      doc: doc.original,
      extensions: [
        basicSetup,
        language.of(modes[fileType(doc.name)]?.[1]() ?? []),
        appearance.of(getTheme()),
        shortcuts,
        EditorView.updateListener.of(update => {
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
    if (doc) editor?.dispatch({ effects: language.reconfigure(modes[fileType(doc.name)]?.[1]() ?? []) });
  }

  return { get view() { return editor; }, createState, mount, refreshAppearance, syncLanguage };
}
