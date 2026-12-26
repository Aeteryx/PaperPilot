import DOMPurify from "dompurify";
import { parseMarkdown, fold, slug } from "./markdown-parser.js";

function externalUrl(href) {
  const ip = /^(?:\d{1,3}(?:\.\d{1,3}){3}|\[[0-9a-f:.]+\])(?::\d+)?(?:[/?#]|$)/i.test(href);
  if (!ip && !/^https?:\/\//i.test(href)) return;
  try { return new URL(ip ? "http://" + href : href).href; }
  catch { return; }
}

function decoded(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

export function createMarkdownPreview(element, onMissingHeading, options) {
  const urls = new Set();
  const release = () => {
    for (const url of urls) URL.revokeObjectURL(url);
    urls.clear();
  };
  async function image(slot, token, doc) {
    // Keep Marked's plain alt text and decode entities once without loading any URL.
    const inert = document.createElement("template");
    inert.innerHTML = token.markup;
    const meta = inert.content.querySelector("img");
    const alt = meta?.alt ?? token.text;
    slot.className = "image-alt";
    slot.textContent = "[" + (alt || options.t("image")) + "]";
    slot.title = options.t("imageMissing");
    try {
      const path = meta?.getAttribute("src")?.split(/[?#]/)[0];
      if (!path || /^(?:[a-z][\w+.-]*:|[\\/])/i.test(path)) return;
      const file = await options.image(doc, path);
      if (!file || !element.contains(slot)) return;
      const img = document.createElement("img");
      const url = URL.createObjectURL(file);
      urls.add(url);
      img.className = "local-image";
      img.alt = alt;
      img.title = meta.title;
      img.onload = () => {
        if (element.contains(slot)) options.replaceImage(slot, img);
        URL.revokeObjectURL(url);
        urls.delete(url);
      };
      img.onerror = () => { URL.revokeObjectURL(url); urls.delete(url); };
      img.src = url;
    } catch { /* Keep the placeholder for missing or inaccessible files. */ }
  }

  function jump(heading) {
    if (!heading) { onMissingHeading(); return; }
    element.scrollTop += heading.getBoundingClientRect().top - element.getBoundingClientRect().top;
    heading.focus({ preventScroll: true });
    options.rendered(true, true);
  }

  function render(source, doc) {
    release();
    const marker = crypto.randomUUID() + "-";
    const { html, images } = parseMarkdown(source, marker);
    const template = document.createElement("template");
    template.innerHTML = html;
    // DOMPurify trims attribute edges. Retain multiline title text only,
    // without restoring any original markup or navigation attributes.
    const titles = new Map();
    for (const a of template.content.querySelectorAll("a[title]")) {
      if (!a.title.includes("\n")) continue;
      const id = marker + titles.size;
      a.dataset.ppTitle = id;
      titles.set(id, a.title);
    }
    const clean = DOMPurify.sanitize(template.content, {
      RETURN_DOM_FRAGMENT: true,
      FORBID_TAGS: ["img", "video", "audio", "form", "style", "svg", "math", "picture", "source"],
      FORBID_ATTR: ["style", "src", "srcset", "data-heading", "data-source", "data-end", "id", "name", "background", "ping"]
    });
    for (const a of clean.querySelectorAll("a[data-pp-title]")) {
      if (titles.has(a.dataset.ppTitle)) a.title = titles.get(a.dataset.ppTitle);
      delete a.dataset.ppTitle;
    }
    element.replaceChildren(clean);
    for (const node of element.querySelectorAll("[data-pp-pos]")) {
      const pos = node.dataset.ppPos;
      if (pos.startsWith(marker)) node.dataset.source = pos.slice(marker.length);
      delete node.dataset.ppPos;
    }
    for (const slot of element.querySelectorAll("span[data-pp-image]")) {
      const key = slot.dataset.ppImage;
      delete slot.dataset.ppImage;
      if (key.startsWith(marker)) image(slot, images[key.slice(marker.length)], doc);
    }
    const targets = new Map();
    const anchors = new Map();
    for (const heading of element.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
      const title = fold(heading.textContent);
      const base = slug(title) || "section";
      let anchor = base;
      for (let number = 1; anchors.has(anchor); number++) anchor = base + "-" + number;
      anchors.set(anchor, heading);
      heading.id = "preview-" + anchor;
      heading.tabIndex = -1;
      if (!targets.has(title) || (heading.tagName === "H2" && targets.get(title).tagName !== "H2")) targets.set(title, heading);
    }
    for (const link of element.querySelectorAll("a[href]")) {
      const href = link.getAttribute("href");
      const external = externalUrl(href);
      link.removeAttribute("target");
      link.removeAttribute("rel");
      if (external) {
        link.href = external;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        continue;
      }
      if (/^mailto:[^?\s@]+@[^?\s@]+(?:\?[^\s]*)?$/i.test(href)) continue;
      link.removeAttribute("href");
      if (/^[a-z][\w+.-]*:|^[\\/]/i.test(href)) continue;
      const [file, ...rest] = href.split("#");
      const fragment = fold(decoded(rest.join("#")));
      const name = fold(decoded(file));
      const heading = file ? targets.get(name) ?? anchors.get(name) : find(fragment);
      const explicit = rest.length || /^\.\.?\//.test(name);
      const path = file && (explicit || (!targets.has(name) && /[\\/]|\.[^.\s]+$/.test(name)));
      link.href = "#";
      link.onclick = event => {
        event.preventDefault();
        if (path) options.open(doc, file, fragment);
        else jump(heading);
      };
    }
    function find(title) {
      return anchors.get(title) ?? targets.get(title) ?? anchors.get(slug(title));
    }
    for (const table of element.querySelectorAll("table")) {
      const wrapper = document.createElement("div");
      wrapper.className = "table-scroll";
      table.before(wrapper);
      wrapper.append(table);
    }
    if (doc.previewJump) {
      const title = doc.previewJump;
      delete doc.previewJump;
      return () => jump(find(title));
    }
  }
  return { render, release };
}
