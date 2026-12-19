import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { editorPhrases } from "./i18n.js";

export function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

export function themeExtension(dark, locale) {
  return [
    EditorView.theme({}, { dark }),
    EditorState.phrases.of(editorPhrases(locale)),
    syntaxHighlighting(HighlightStyle.define([
      { tag: [tags.keyword, tags.operatorKeyword], color: "var(--code-keyword)" },
      { tag: [tags.string, tags.regexp], color: "var(--code-string)" },
      { tag: [tags.comment, tags.lineComment], color: "var(--code-comment)", fontStyle: "italic" },
      { tag: [tags.number, tags.bool, tags.atom], color: "var(--code-number)" },
      { tag: [tags.propertyName, tags.attributeName, tags.tagName], color: "var(--code-property)" },
      { tag: tags.heading, color: "var(--code-keyword)", fontWeight: "700" }
    ]))
  ];
}
