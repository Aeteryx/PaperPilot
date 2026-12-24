import test from "node:test";
import assert from "node:assert/strict";
import { EditorState } from "@codemirror/state";
import { parseMarkdown } from "../src/preview/markdown-parser.js";
import { insertTable } from "../src/editor/markdown-tools.js";
import { markdownDiagnostics, tildeRanges } from "../src/editor/markdown-hints.js";
import { interpolate } from "../src/preview/scroll.js";
import { localImage, relativeTarget } from "../src/filesystem/preview-files.js";

const render = source => parseMarkdown(source, "test-").html.replace(/ data-pp-pos="test-\d+"/g, "").trim();

test("GFM soft breaks, hard breaks and paragraphs", () => {
  assert.equal(render("abc\ndef"), "<p>abc\ndef</p>");
  for (const suffix of ["  ", "\\"]) assert.equal(render("abc" + suffix + "\ndef"), "<p>abc<br>\ndef</p>");
  assert.equal(render("abc\n\ndef"), "<p>abc</p>\n<p>def</p>");
});

test("GFM tables preserve alignment, escapes and row boundaries", () => {
  const table = "| a | b |\n|:--:|--:|\n|1\\|2|3|\n";
  const html = render(table + "line\n\noutside");
  assert.match(html, /<th align="center">a/);
  assert.match(html, /<th align="right">b/);
  assert.match(html, /<td align="center">1\|2/);
  assert.match(html, /<td align="center">line<\/td>\s*<td align="right"><\/td>/);
  assert.match(html, /<\/table>\s*<p>outside/);
  for (const block of ["## heading", "> block", "- item", "~~~\ncode\n~~~"]) {
    assert.equal(render(table + block).match(/<tr>/g).length, 2);
  }
});

test("GFM email and malformed links, custom bare headings", () => {
  assert.match(render("user@example.org"), /href="mailto:user@example.org"/);
  assert.match(render("mailto:user@example.org"), />mailto:user@example.org<\/a>/);
  assert.match(render("[jump](Heading Two)"), /href="Heading%20Two"/);
  assert.match(render('[a](file.md "title")'), /title="title"/);
  for (const raw of ["<http://foo.bar/baz bim>", "< http://foo.bar >", "[a](url &quot;tit&quot;)"]) {
    assert.doesNotMatch(render(raw), /<a /);
  }
});

test("Markdown offsets cover rows, items and repeated paragraphs", () => {
  const text = "test\n\ntest\n\n- a\n- b\n\n|x|y|\n|-|-|\n|1|2|";
  const { html } = parseMarkdown(text, "a");
  for (const key of ["test\n\n-", "- b", "|x|y|", "|1|2|"]) assert.ok(html.includes('data-pp-pos="a' + text.indexOf(key) + '"'));
});

test("images are inert until the workspace resolves them", () => {
  const p = parseMarkdown("![alt](../pic.png) ![x](https://example.org/x.png)", "id");
  assert.doesNotMatch(p.html, /<img|src=/);
  assert.equal(p.images[0].href, "../pic.png");
  assert.equal(p.images[1].text, "x");
});

test("relative paths stay inside an authorized workspace", async () => {
  assert.deepEqual(relativeTarget("a/b/file.md", "../hello%20world.md"), ["a", "hello world.md"]);
  for (const bad of ["../../file", "%2e%2e/%2e%2e/f", "/foo", "C:/a", "a%5Cb", "https://a", "file:///x", "%00"]) {
    assert.throws(() => relativeTarget("a/file.md", bad));
  }
  assert.throws(() => relativeTarget("", "file.md"));
  await assert.rejects(localImage(null, "file.md", "x.png"));
  assert.equal(await localImage(null, "file.md", "x.svg"), undefined);
});

test("single tilde warning keeps valid strikethrough, inline code and escapes intact", () => {
  assert.deepEqual(tildeRanges("1~5 xxxx6~10"), [[1, 10]]);
  assert.match(render("1~5 xxxx6~10"), /<del>5 xxxx6<\/del>/);
  for (const s of ["~~gone~~", "1\\~5 6\\~10", "\x601~5 6~10\x60", "1~5"]) assert.deepEqual(tildeRanges(s), []);
});

test("inserting a table separates preceding and following text", () => {
  let state = EditorState.create({ doc: "before\nafter" });
  insertTable({ state, dispatch(spec) { state = state.update(spec).state; }, focus() {} });
  assert.match(state.doc.toString(), /^before\n\n\| A [\s\S]*\|\n\nafter$/);
  assert.equal(state.doc.lineAt(state.selection.main.head).text, "");
});

test("scroll mapping follows anchors in both directions and falls back to progress", () => {
  const points = [[0,0], [100,300], [500,600]];
  assert.equal(interpolate(points, 100), 300);
  assert.equal(interpolate(points, 450, 1), 300);
  assert.equal(interpolate(points, 800), 600);
  assert.equal(interpolate([[0,0],[200,500]], 100), 250);
});

test("fences strip up to their opening indent and preserve empty code lines in lists", () => {
  assert.equal(render("   ~~~\n   a\n    b\n  c\n   ~~~"), "<pre><code>a\n b\nc\n</code></pre>");
  assert.match(render("- a\n- ~~~\n  b\n\n\n  ~~~\n- c"), /<code>b\n\n\n<\/code>/);
  assert.match(render(">\t\tfoo"), /<code>  foo\n<\/code>/);
  assert.match(render("- outer\n  - inner\n    > quote"), /<ul>[\s\S]*<ul>[\s\S]*<blockquote>/);
});

test("escaped punctuation, character references and code spans retain their meaning", () => {
  assert.equal(render("\\*a\\* &amp; &#x41;"), "<p>*a* &amp; A</p>");
  assert.match(render("[doc](a\\(b\\).md#topic)"), /href="a\(b\).md#topic"/);
  assert.match(render("[doc](<a b%23c.md>)"), /href="a%20b%23c.md"/);
  assert.doesNotMatch(render("[link](/my uri)"), /<a /);
  assert.match(render("[foo](not a link)\n\n[foo]: /url"), /href="\/url">foo<\/a>\(not a link\)/);
  const tick = String.fromCharCode(96);
  const code = tick + "a\\|b ~text~" + tick;
  assert.match(render("| A | B |\n|---|---|\n| " + code + " | c |"), /<code>a\|b ~text~<\/code>/);
  assert.match(render("[link [one [two]]](doc.md)"), /href="doc.md">link \[one \[two\]\]/);
});

test("GFM tagfilter keeps disallowed tags inert and leaves code alone", () => {
  for (const tag of ["TITLE", "textarea", "style", "xmp", "iframe", "noembed", "noframes", "script", "plaintext"]) {
    const html = render("<" + tag + ">x</" + tag + ">");
    assert.doesNotMatch(html, new RegExp("</?" + tag, "i"));
    assert.ok(html.includes("&lt;" + tag));
  }
  assert.match(render("~~~\n<script>\n~~~"), /&lt;script&gt;/);
});

test("single tilde hints match the actual preview, including nested and multiline text", () => {
  for (const source of ["1~5\n6~10", "**1~5 6~10**", "*1~5 6~10*", "***1~5 6~10***",
    "> 1~5\n> 6~10", "- 1~5\n  6~10", "[1~5 6~10](doc.md)", "~one~ and ~two~",
    "1~5\n\n6~10", "~~~\n1~5 6~10\n~~~", "! [a](b)\n\n![1~5 6~10](image.png)"]) {
    const ranges = tildeRanges(source);
    assert.equal(ranges.length, render(source).match(/<del>/g)?.length ?? 0, source);
    let fixed = source;
    for (const [from,to] of ranges.reverse()) {
      assert.equal(source[from] + source[to - 1], "~~");
      fixed = fixed.slice(0,from) + "\\~" + fixed.slice(from + 1,to - 1) + "\\~" + fixed.slice(to);
    }
    assert.doesNotMatch(render(fixed), /<del>/);
  }
});

test("table hints respect cell boundaries, escaped pipes and long tables", () => {
  const head = "| A | B |\n|---|---|\n";
  assert.deepEqual(tildeRanges(head + "|1~5|6~10|"), []);
  const row = head + "| ~a\\|b~ | **1~5 6~10** |";
  assert.deepEqual(tildeRanges(row).map(([a,b]) => row.slice(a,b)), ["~a\\|b~","~5 6~"]);
  const table = head + "|1~5|6~10|\n".repeat(5000);
  assert.deepEqual(markdownDiagnostics(table + "text"), [{ from:table.length,to:table.length+1,key:"tableHint" }]);
  assert.deepEqual(markdownDiagnostics(table + "\ntext"), []);
});

test("malformed URLs never link only a prefix, valid titles remain clickable", () => {
  for (const source of ["[x](https://example.com/a b)", "<https://example.com/a b>"]) {
    assert.doesNotMatch(render(source), /<a /);
    const sentence = "see " + source + " for details";
    assert.deepEqual(markdownDiagnostics(sentence), [{ from: 4, to: 4 + source.length, key: "urlHint" }]);
  }
  for (const source of ['[x](https://example.com/a "my title")', "[x](<https://example.com/a b>)",
    "[x](https://example.com/a%20b)", "https://example.com/a next"]) {
    assert.match(render(source), /<a /);
    assert.deepEqual(markdownDiagnostics(source), []);
  }
});

const hintKeys = source => markdownDiagnostics(source).map(h => h.key);

test("P0-05 and P1-05 broken destinations do not turn into partial external links", () => {
  for (const input of ["[x](https://e.org/a b", "[x](https://e.org/a(b) c)", "[x]https://e.org)", "[x](http://e.org"]) {
    assert.doesNotMatch(render(input), /<a /);
    assert.equal(hintKeys(input).length, 1);
  }
  for (const input of ["[x](https://e.org/a(b))", "[x](<https://e.org/a b>)", '[x](https://e.org/a "title")']) {
    assert.match(render(input), /<a /);
    assert.deepEqual(hintKeys(input), []);
  }
  assert.deepEqual(hintKeys("[x](#missing)"), ["anchorHint"]);
  assert.deepEqual(hintKeys("[x](#next-section)\n\n## Next **section**"), []);
  assert.deepEqual(hintKeys("## A\n## A\n\n[x](#a-1)"), []);
  assert.deepEqual(hintKeys("[x](other.md#section)"), []);
});

test("P1-01 to P1-03 preserve block boundaries and multiline title text", () => {
  assert.match(render("<div>\nhello\n\n*text*"), /hello\n<p>/);
  assert.match(render("> <div>\n> foo\n\nbar"), /foo\n<\/blockquote>/);
  assert.match(render("[x]: doc.md '\nfirst\nlast\n'\n\n[x]"), /title="\nfirst\nlast\n"/);
  assert.match(render("- item\n  - child"), /item\n<ul>/);
  assert.match(render("- item\n  > quote"), /item\n<blockquote>/);
});

test("P1-04 inline code warnings respect escapes, matching runs and code blocks", () => {
  const tick = String.fromCharCode(96);
  assert.deepEqual(hintKeys("call "+tick+"method()"), ["inlineHint"]);
  for (const s of ["\\"+tick, tick+"a\nb"+tick, tick+tick+"a"+tick+"b"+tick+tick, "~~~\n"+tick+"\n~~~"]) {
    assert.deepEqual(hintKeys(s), []);
  }
});

test("P1-06 table diagnostics distinguish delimiters, hidden cells, and escapes", () => {
  for (const mid of ["|---|","|---|abc|","|-|"]) {
    assert.deepEqual(hintKeys("|a|b|\n"+mid+"\n|1|2|"),["separatorHint"]);
  }
  const header = "|A|B|\n|---|---|\n";
  assert.deepEqual(hintKeys(header+"|1|2|3|"),["extraCellHint"]);
  assert.deepEqual(hintKeys(header+"|1\\|2|3|"),[]);
  assert.deepEqual(hintKeys("~~~\n"+header+"|1|2|3|\n~~~"),[]);
});

test("P1-07 nested and very long fences do not depend on the viewport", () => {
  for (const src of ["> ~~~js\n> x", "- ~~~\n  x", "- item\n  ~~~~\n  ~~~", "~~~"+"a".repeat(17000), "a\n\n".repeat(10000)+"~~~js\nx"]) {
    const hints = markdownDiagnostics(src);
    assert.equal(hints.length,1);
    assert.equal(hints[0].key,"fenceHint");
    assert.match(src.slice(hints[0].from,hints[0].to),/^~{3,}$/);
  }
  assert.deepEqual(hintKeys("> ~~~\n> x\n> ~~~~"),[]);
  assert.deepEqual(hintKeys("- ~~~\n  x\n  ~~~"),[]);
});
