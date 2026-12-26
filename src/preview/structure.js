import { xmlLanguage } from "@codemirror/lang-xml";
import { jsonLanguage } from "@codemirror/lang-json";
import { isMap, isSeq } from "yaml";
import { parseYaml } from "../editor/yaml.js";

const batchSize = 100;

// Remember lazy branches without keeping detached DOM or loading closed subtrees.
const loaders = new WeakMap();
export function treeState(root) {
  return Array.from(root.querySelectorAll("details[data-source]"), node =>
    [Number(node.dataset.source), node.open, node.childElementCount - 1 - Number(node.lastElementChild.tagName === "BUTTON")]);
}

export function restoreTree(root, rows) {
  if (!rows?.length) return;
  const saved = new Map(rows.map(([key, open, count]) => [key, { open, count }]));
  const pending = Array.from(root.children);
  while (pending.length) {
    const node = pending.pop();
    if (node.tagName !== "DETAILS") continue;
    const state = saved.get(Number(node.dataset.source));
    if (!state) continue;
    const load = loaders.get(node);
    if (load && (state.open || state.count)) load(state.count);
    node.open = state.open;
    for (const child of node.children) if (child.tagName === "DETAILS") pending.push(child);
  }
}

function branch(label, children, open, t) {
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = label;
  details.append(summary);

  function load() {
    const fragment = document.createDocumentFragment();
    for (let count = 0; count < batchSize; count++) {
      const next = children.next();
      if (next.done) {
        details.append(fragment);
        return;
      }
      fragment.append(next.value);
    }
    const more = document.createElement("button");
    more.type = "button";
    more.textContent = t("previewMore");
    more.onclick = () => { more.remove(); load(); };
    details.append(fragment, more);
  }

  details.open = open;
  function ensure(count = 0) {
    if (details.childElementCount === 1) load();
    while (details.childElementCount - 2 < count && details.lastElementChild.tagName === "BUTTON") {
      details.lastElementChild.click();
    }
  }
  loaders.set(details, ensure);
  if (open) ensure();
  else details.addEventListener("toggle", () => { if (details.open) ensure(); });
  return details;
}

function line(text) {
  const element = document.createElement("div");
  element.textContent = text;
  return element;
}

function position(element, offset, end) {
  if (end != null) element.dataset.end = end;
  if (offset != null) element.dataset.source = offset;
  return element;
}

function jsonNode(node, source, label, open, t, offset = node.from) {
  if (node.name !== "Object" && node.name !== "Array") {
    return position(line(label + source.slice(node.from, node.to)), offset);
  }

  function* children() {
    let index = 0;
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (node.name === "Object") {
        if (child.name !== "Property") continue;
        const key = child.firstChild;
        yield jsonNode(child.lastChild, source, source.slice(key.from, key.to) + ": ", false, t, key.from);
      } else if (!["[", "]", ","].includes(child.name)) {
        yield jsonNode(child, source, String(index++) + ": ", false, t);
      }
    }
  }

  const type = node.name === "Object" ? "{…}" : "[…]";
  return position(branch(label + type, children(), open, t), offset, node.to);
}

export function renderJsonPreview(source, t) {
  const tree = jsonLanguage.parser.parse(source);
  let invalid = false;
  tree.iterate({ enter(node) { if (node.type.isError) { invalid = true; return false; } } });
  if (invalid) {
    JSON.parse(source); // Include the parser's line and column in the error dialog.
    throw new Error("previewInvalid");
  }
  return jsonNode(tree.topNode.firstChild, source, "", true, t);
}

export function parseXmlPreview(source) {
  // A document with a DTD can expand entities while parsing. Keep previews limited to document content.
  if (/<!DOCTYPE\b/.test(source)) throw new Error("previewDoctype");
  const xml = new DOMParser().parseFromString(source, "application/xml");
  const parserErrors = ["http://www.w3.org/1999/xhtml", "http://www.mozilla.org/newlayout/xml/parsererror.xml"];
  const invalid = parserErrors.map(ns => xml.getElementsByTagNameNS(ns, "parsererror")[0]).find(Boolean);
  if (invalid) {
    throw new Error(invalid.textContent || "previewInvalid");
  }
  return xml;
}

function xmlNode(node, open, t) {
  if (node.nodeType !== Node.ELEMENT_NODE) {
    if (node.nodeType === Node.COMMENT_NODE) return line("<!--" + node.nodeValue + "-->");
    if (node.nodeType === Node.CDATA_SECTION_NODE) return line("<![CDATA[" + node.nodeValue + "]]>");
    if (node.nodeType === Node.PROCESSING_INSTRUCTION_NODE) return line("<?" + node.target + " " + node.data + "?>");
    return line(node.nodeValue);
  }

  const attributes = [...node.attributes].map(attribute => " " + attribute.name + "=" + JSON.stringify(attribute.value)).join("");
  const label = "<" + node.tagName + attributes;
  if (!node.hasChildNodes()) return line(label + " />");

  function* children() {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE && !child.nodeValue.trim()) continue;
      yield position(xmlNode(child, false, t), child.sourceOffset, child.sourceEnd);
    }
  }
  return branch(label + ">", children(), open, t);
}

export function renderXmlPreview(source, t) {
  const xml = parseXmlPreview(source);
  // Match opening tags in document order, including repeated sibling names.
  const elements = xml.getElementsByTagName("*");
  let i = 0;
  xmlLanguage.parser.parse(source).iterate({ enter(node) {
    if (node.name === "Element" && i < elements.length) {
      const element = elements[i++];
      element.sourceOffset = node.from;
      element.sourceEnd = node.to;
    }
  } });
  return position(xmlNode(xml.documentElement, true, t), xml.documentElement.sourceOffset);
}


function yamlSource(node, source) {
  if (!node) return "null";
  return node.range ? source.slice(node.range[0], node.range[1]).trimEnd() : String(node);
}

function yamlNode(node, source, label, open, t, offset = node?.range?.[0]) {
  const metadata = [node?.anchor && "&" + node.anchor, node?.tag].filter(Boolean).join(" ");
  const heading = label + (metadata ? metadata + " " : "");
  if (!isMap(node) && !isSeq(node)) {
    const value = line(heading + yamlSource(node, source));
    value.className = "yaml-value";
    return position(value, offset);
  }

  function* children() {
    for (const [index, item] of node.items.entries()) {
      if (isMap(node)) {
        yield yamlNode(item.value, source, yamlSource(item.key, source) + ": ", false, t, item.key?.range?.[0]);
      } else {
        yield yamlNode(item, source, index + ": ", false, t);
      }
    }
  }
  return position(branch(heading + (isMap(node) ? "{…}" : "[…]"), children(), open, t), offset, node.range?.[1]);
}

export function renderYamlPreview(source, t) {
  const documents = parseYaml(source);
  const fragment = document.createDocumentFragment();
  for (const [index, doc] of documents.entries()) {
    const label = documents.length > 1 ? t("yamlDocument") + " " + (index + 1) + " · " : "";
    fragment.append(yamlNode(doc.contents, source, label, index === 0, t));
  }
  return fragment;
}
