export const snippets = {
  py: [
    ["function", "def function_name():\n    pass"],
    ["class", "class ClassName:\n    def __init__(self):\n        pass"],
    ["if", "if condition:\n    pass"],
    ["for", "for item in items:\n    pass"],
    ["try", "try:\n    pass\nexcept Exception as error:\n    raise"],
    ["main", 'if __name__ == "__main__":\n    main()']
  ],
  js: [
    ["function", "function functionName() {\n  return null;\n}"],
    ["arrow", "const functionName = () => {\n  return null;\n};"],
    ["if", "if (condition) {\n  // TODO\n}"],
    ["for", "for (const item of items) {\n  // TODO\n}"],
    ["try", "try {\n  // TODO\n} catch (error) {\n  console.error(error);\n}"],
    ["import", 'import { name } from "./module.js";'],
    ["log", "console.log(value);"]
  ],
  xml: [
    ["declaration", '<?xml version="1.0"?>'],
    ["element", "<element>\n</element>"],
    ["emptyElement", "<element />"],
    ["attribute", 'name="value"'],
    ["cdata", "<![CDATA[\n]]>"]
  ],
  json: [
    ["object", "{\n  \n}"], ["array", "[\n  \n]"],
    ["property", '"key": "value"'], ["boolean", "true"], ["nullValue", "null"]
  ],
  bat: [
    ["batchHeader", "@echo off\nsetlocal"],
    ["variable", 'set "NAME=value"'],
    ["label", ":label"],
    ["if", "if defined NAME (\n    echo %NAME%\n)"],
    ["for", "for %%I in (items) do (\n    echo %%I\n)"],
    ["exitCode", "exit /b 0"]
  ]
};

export function insertSnippet(view, template) {
  const { state } = view;
  const line = state.doc.lineAt(state.selection.main.from);
  const indentation = line.text.match(/^\s*/)[0];
  const value = template.replace(/\n/g, "\n" + indentation);
  view.dispatch({ ...state.replaceSelection(value), userEvent: "input" });
  view.focus();
}
