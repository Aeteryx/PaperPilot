import { Marked, Renderer, Tokenizer } from "marked";

export const fold = value => value.trim().normalize("NFC").toLowerCase();
export const slug = value => fold(value).replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "").replace(/\s+/g, "-");

// Attach positions before generating HTML. A private marker prevents raw HTML from
// choosing a local file or supplying its own scroll coordinates.
export function parseMarkdown(source, marker) {
  const images = [];
  const positions = new WeakMap();
  const renderer = new Renderer();
  for (const name of ["paragraph", "heading", "blockquote", "list", "listitem", "code", "hr", "table"]) {
    const standard = renderer[name];
    renderer[name] = function(token) {
      let html = standard.call(this, token);
      // A tight list has no paragraph wrapper before a nested block.
      if (name === "listitem" && !token.loose && token.tokens.some(t => t.type === "list" || t.type === "blockquote")) {
        html = html.replace(/([^\n>])(?=<(?:ul|ol|blockquote)(?: |>))/, "$1\n");
      }
      const start = positions.get(token);
      if (start == null) return html;
      const tag = offset => ' data-pp-pos="' + marker + offset + '"';
      if (name === "table") {
        let offset = start, header = true;
        return html.replace(/<tr>/g, () => {
          const row = "<tr" + tag(offset) + ">";
          offset = source.indexOf("\n", offset) + 1;
          if (header) offset = source.indexOf("\n", offset) + 1;
          header = false;
          return row;
        });
      }
      return html.replace(/^<\w+/, match => match + tag(start));
    };
  }
  // GFM tagfilter applies to raw HTML tokens only, before the DOM sanitizer.
  renderer.html = ({ text, block }) => (block && !text.endsWith("\n") ? text + "\n" : text).replace(
    /<(?=\/?(?:title|textarea|style|xmp|iframe|noembed|noframes|script|plaintext)(?:\s|\/?>|$))/gi,
    "&lt;"
  );
  renderer.br = () => "<br>\n";
  const standardImage = renderer.image;
  renderer.image = function(token) {
    const index = images.push({ ...token, markup: standardImage.call(this, token) }) - 1;
    return '<span data-pp-image="' + marker + index + '"></span>';
  };
  const { md, tokens } = lexMarkdown(source, renderer);
  let offset = 0;
  for (const token of tokens) {
    const start = source.startsWith(token.raw, offset) ? offset : source.indexOf(token.raw, offset);
    if (start < 0) continue;
    positions.set(token, start);
    if (token.type === "list") {
      let itemStart = start;
      for (const item of token.items) {
        positions.set(item, itemStart);
        itemStart += item.raw.length;
      }
    }
    offset = start + token.raw.length;
  }
  return { html: md.parser(tokens), images };
}

// The preview and the editor must agree on the block and inline grammar.
export function lexMarkdown(source, renderer = new Renderer()) {
  const md = new Marked({ gfm: true, breaks: false, renderer, tokenizer: {
    link(src) {
      // Let the standard tokenizer accept titles and bracketed destinations first.
      const prefix = /^\[[^\]\\\n]*\](\()?https?:\/\//i.exec(src);
      if (prefix) {
        const valid = Tokenizer.prototype.link.call(this, src);
        if (valid) return valid;
        // Do not allow autolinks to consume only a prefix of a broken target.
        let depth = 1, end = prefix[0].length;
        for (; end < src.length && src[end] !== "\n"; end++) {
          if (src[end] === "\\" && src[end+1] && src[end+1] !== "\n") end++;
          else if (src[end] === "(") depth++;
          else if (src[end] === ")" && --depth === 0) { end++; break; }
        }
        if (prefix[1] || !depth) {
          const raw = src.slice(0, end);
          return { type: "text", raw, text: raw, invalidUrlLength: end, brokenLink: !prefix[1] || !!depth };
        }
      }
      // Bare headings may contain spaces. Do not consume link titles, escapes or entities.
      const match = /^\[([^\]\\\n]+)\]\(([^()<>\n\\"']+[ \t][^()<>\n\\"']+)\)/.exec(src);
      if (!match || /^[\\/]|^[a-z][\w+.-]*:|&(?:#\w+|\w+);/i.test(match[2].trim())) return false;
      const label = match[1].trim().replace(/\s+/g, " ").toLowerCase();
      if (this.lexer.tokens.links[label] || !match[2].trim()) return false;
      return { type: "link", raw: match[0], href: match[2].trim(), text: match[1],
        tokens: this.lexer.inlineTokens(match[1]) };
    },
    autolink(src) {
      const invalid = /^<[ \t]*https?:\/\/[^<>\n]*>/i.exec(src);
      if (invalid && !/[ \t]/.test(invalid[0])) return false;
      if (!invalid) return false;
      return { type: "text", raw: invalid[0], invalidUrlLength: invalid[0].length, text: invalid[0].replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"), escaped: true };
    }
  } });
  return { md, tokens: md.lexer(source) };
}
