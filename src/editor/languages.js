import { markdown } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { css } from "@codemirror/lang-css";
import { xml } from "@codemirror/lang-xml";
import { json } from "@codemirror/lang-json";
import { yaml } from "@codemirror/lang-yaml";
import { javascript } from "@codemirror/lang-javascript";
import { StreamLanguage } from "@codemirror/language";

const batch = StreamLanguage.define({
  token(stream) {
    if (stream.sol() && stream.match(/\s*@?(?:rem\b|::).*/i)) return "comment";
    if (stream.match(/%\w+%|%%?~?[a-z0-9]|![\w]+!/i)) return "variableName";
    if (stream.match(/"[^"]*"/)) return "string";
    if (stream.match(/\b(?:echo|set|setlocal|endlocal|if|else|for|in|do|goto|call|exit|pause|shift)\b/i)) return "keyword";
    if (!stream.eatSpace()) stream.next();
    return null;
  }
});

export const modes = {
  md: ["Markdown", markdown],
  py: ["Python", python],
  xml: ["XML", xml],
  json: ["JSON", json],
  yaml: ["YAML", yaml],
  js: ["JavaScript", javascript],
  css: ["CSS", css],
  bat: ["Batch", () => batch]
};

const aliases = new Map(Object.entries({
  markdown: "md", yml: "yaml", cmd: "bat", mjs: "js", cjs: "js", webmanifest: "json",
  xsd: "xml", xsl: "xml", xslt: "xml", svg: "xml", pyw: "py", pyi: "py"
}));

export function fileType(name) {
  const extension = name.split(".").pop().toLowerCase();
  return aliases.get(extension) ?? (Object.hasOwn(modes, extension) ? extension : "");
}

export function previewType(name) {
  if (/\.svg$/i.test(name)) return "svg";
  const type = fileType(name);
  return ["md", "json", "xml", "yaml"].includes(type) ? type : "";
}
