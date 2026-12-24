import { indentLess, indentMore, indentSelection, isolateHistory, toggleComment } from "@codemirror/commands";
import { fileType, modes, previewType } from "./languages.js";
import { blockTool, lineTool, wrapTool, insertTable } from "./markdown-tools.js";
import { insertSnippet, snippets } from "./code-tools.js";
import { formatCode } from "./format-code.js";
import { parseYaml } from "./yaml.js";
import { $, button } from "../utils/dom.js";

function parseXml(value) {
  const xml = new DOMParser().parseFromString(value, "application/xml");
  if (xml.querySelector("parsererror")) throw new Error(xml.querySelector("parsererror").textContent);
}

export function renderTools({ active, editor, t, action, onlyPreview, togglePreview, toggleWrap }) {
  const tools = $("tools");
  tools.hidden = !active;
  tools.replaceChildren();
  if (!active) return;
  const type = fileType(active.name);
  const add = (key, fn) => tools.append(button(t(key), action(fn, key)));
  const title = document.createElement("strong");
  title.textContent = modes[type]?.[0] ?? t("chooseFormat");
  tools.append(title);
  add("indent", () => indentMore(editor));
  if (["py", "js", "xml", "css", "yaml"].includes(type)) add("comment", () => toggleComment(editor));
  if (["css", "js", "yaml"].includes(type)) {
    if (type !== "js") add("outdent", () => indentLess(editor));
    add("format", async () => {
      const source = editor.state.doc;
      const formatted = await formatCode(source.toString(), type);
      if (editor.state.doc !== source || formatted === source.toString()) return;
      editor.dispatch({ changes: { from: 0, to: source.length, insert: formatted }, annotations: isolateHistory.of("full"), userEvent: "input.format" });
    });
  }
  if (["json", "xml", "yaml"].includes(type)) add("validate", () => {
    const value = active.state.doc.toString();
    if (type === "json") JSON.parse(value);
    else if (type === "yaml") parseYaml(value);
    else parseXml(value);
    $("notice").textContent = t("valid");
  });
  if (type === "json") {
    add("compact", () => {
      const value = active.state.doc.toString();
      JSON.parse(value);
      const compact = value.replace(/("(?:\\.|[^"\\])*")|\s+/g, (_, quoted) => quoted ?? "");
      editor.dispatch({ changes: { from: 0, to: active.state.doc.length, insert: compact } });
    });
  }
  if (type === "json") add("format", () => {
    const value = active.state.doc.toString();
    // Validate first, then format tokens without altering key order or numeric spelling.
    JSON.parse(value);
    const tokens = value.match(/"(?:\\.|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g);
    let depth = 0;
    let result = "";
    const newline = () => "\n" + "  ".repeat(depth);
    tokens.forEach((token, index) => {
      const previous = tokens[index - 1];
      if (token === "}" || token === "]") {
        depth--;
        if (previous !== "{" && previous !== "[") result += newline();
      } else if (previous === "{" || previous === "[" || previous === ",") result += newline();
      result += token === ":" ? ": " : token;
      if (token === "{" || token === "[") depth++;
    });
    editor.dispatch({ changes: { from: 0, to: active.state.doc.length, insert: result + "\n" } });
  });
  const group = items => {
    const container = document.createElement("div");
    container.className = "tool-group";
    for (const [key, label, fn] of items) {
      const control = button(label || t(key), action(fn));
      control.title = t(key);
      control.setAttribute("aria-label", t(key));
      container.append(control);
    }
    tools.append(container);
  };
  if (snippets[type]) {
    group([
      ["outdent", "", () => indentLess(editor)],
      ...(["py", "js", "xml", "json"].includes(type) ? [["autoIndent", "", () => indentSelection(editor)]] : []),
      ...(type === "bat" ? [["comment", "", () => lineTool(editor, "REM ", /^rem\s+/i)]] : [])
    ]);
    group(snippets[type].map(([key, value]) => [key, "", () => insertSnippet(editor, value)]));
  }
  if (type === "md") {
    const wrap = button("↩", action(toggleWrap));
    wrap.id = "wrapMarkdown";
    wrap.title = t("autoWrap");
    wrap.setAttribute("aria-label", wrap.title);
    wrap.setAttribute("aria-pressed", String(localStorage.wrapMarkdown !== "false"));
    tools.append(wrap);
    group([1, 2, 3, 4].map(level => [
      `heading${level}`, `H${level}`, () => lineTool(editor, "#".repeat(level) + " ", /^#{1,6}(?:\s+|$)/)
    ]));
    group([
      ["bold", "B", () => wrapTool(editor, "**", "**", t("text"))],
      ["italic", "I", () => wrapTool(editor, "_", "_", t("text"))],
      ["strike", "S̶", () => wrapTool(editor, "~~", "~~", t("text"))],
      ["inlineCode", "<>", () => wrapTool(editor, "`", "`", t("code"))]
    ]);
    group([
      ["bullet", "", () => lineTool(editor, "- ", /^(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/)],
      ["ordered", "", () => lineTool(editor, "1. ", /^(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, true)],
      ["task", "", () => lineTool(editor, "- [ ] ", /^(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/)],
      ["quote", "", () => lineTool(editor, "> ", /^>\s?/)]
    ]);
    group([
      ["link", "", () => wrapTool(editor, "[", "](https://example.com)", t("text"))],
      ["image", "", () => wrapTool(editor, "![", "](image.png)", t("text"))],
      ["codeBlock", "", () => blockTool(editor, "```\n", "\n```")],
      ["rule", "", () => blockTool(editor, "\n---\n")],
      ["table", "", () => insertTable(editor)]
    ]);
  }
  if (previewType(active.name)) add(onlyPreview ? "edit" : "preview", togglePreview);
}


