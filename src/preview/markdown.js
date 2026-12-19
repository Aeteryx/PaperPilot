import { Marked } from "marked";
import DOMPurify from "dompurify";

const markdown = new Marked({
  tokenizer: {
    link(source) {
      // Allow bare heading names with spaces alongside standard Markdown links.
      const match = /^\[([^\]\n]+)\]\(([^()<>\n]+[ \t][^()<>\n]+)\)/.exec(source);
      if (match && !/["']\s*$/.test(match[2]) && !/^\w+:\/\//.test(match[2])) {
        return { type: "link", raw: match[0], href: encodeURIComponent(match[2].trim()), text: match[1],
          tokens: this.lexer.inlineTokens(match[1]) };
      }
      return false;
    }
  }
});

const fold = value => value.trim().normalize("NFC").toLowerCase();
const slug = value => fold(value).replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "").replace(/\s+/g, "-");

function externalUrl(href) {
  const ip = /^(?:\d{1,3}(?:\.\d{1,3}){3}|\[[0-9a-f:.]+\])(?::\d+)?(?:[/?#]|$)/i.test(href);
  if (!ip && !/^https?:\/\//i.test(href)) return;
  try { return new URL(ip ? "http://" + href : href).href; }
  catch { return; }
}

export function createMarkdownPreview(element, onMissingHeading) {
  let destinations = new Map();
  element.onclick = event => {
    const link = event.target.closest("a[data-heading]");
    if (!link) return;
    event.preventDefault();
    const heading = destinations.get(link.dataset.heading);
    if (!heading) return onMissingHeading();
    element.scrollTop += heading.getBoundingClientRect().top - element.getBoundingClientRect().top;
    heading.focus({ preventScroll: true });
  };

  return source => {
    element.innerHTML = DOMPurify.sanitize(markdown.parse(source), {
      FORBID_TAGS: ["img", "video", "audio", "form", "style"],
      FORBID_ATTR: ["style", "src", "srcset", "data-heading", "id", "name"]
    });
    destinations = new Map();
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
      let name = href;
      try { name = decodeURIComponent(href); } catch { /* keep literal percent signs */ }
      const fragment = name.startsWith("#");
      const title = fold(fragment ? name.slice(1) : name);
      const heading = fragment ? anchors.get(title) ?? targets.get(title) ?? anchors.get(slug(title))
        : targets.get(title) ?? anchors.get(title);
      link.dataset.heading = heading?.id ?? "";
      if (heading) destinations.set(heading.id, heading);
      link.href = heading ? "#" + heading.id : "#";
    }
    for (const table of element.querySelectorAll("table")) {
      const wrapper = document.createElement("div");
      wrapper.className = "table-scroll";
      table.before(wrapper);
      wrapper.append(table);
    }
  };
}
