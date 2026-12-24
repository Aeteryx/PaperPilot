// Run from the repository root against the local build, with Playwright available.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const { spawn } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { createHash } = require("node:crypto");
const { resolve } = require("node:path");
const { once } = require("node:events");

async function check() {
  const cases = JSON.parse(readFileSync(0, "utf8").replace(/^\uFEFF/, ""));
  if (cases.length !== 677 || cases.some(([id], i) => id !== i + 1))
    throw Error("Expected GFM examples 1–677");
  const port = 18768,
    origin = "http://127.0.0.1:" + port;
  const server = spawn(
    process.execPath,
    [resolve(process.argv[2] || "dist", "start.mjs"), String(port)],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  let browser;
  try {
    const [ready] = await Promise.race([
      once(server.stdout, "data"),
      once(server, "exit").then(() => {
        throw Error("Local server stopped");
      }),
    ]);
    if (!ready.toString().includes(origin + "/")) throw Error("Check local server port");
    browser = await chromium.launch({
      channel: process.env.GFM_BROWSER || "msedge",
      headless: true,
    });
    const page = await browser.newPage();
    const blocked = [];
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (url.startsWith(origin + "/")) return route.continue();
      blocked.push(url);
      return route.abort();
    });
    await page.goto(origin);
    const rows = await page.evaluate(async (inputs) => {
      const { createMarkdownPreview } = await import(
        "/assets/preview/markdown.js"
      );
      const el = document.createElement("article");
      document.body.append(el);
      const jumps = [];
      const { render } = createMarkdownPreview(el, () => jumps.push("missing"), {
        open: (_, path, fragment) => jumps.push([path, fragment]),
        t: (k) => k,
        image: async () => undefined,
        rendered: (_, jump) => { if (jump) jumps.push("heading"); },
      });
      render("## v1.2\n## A/B\n## file.md\n\n[1](v1.2) [2](#v1.2) [3](A/B) [4](file.md) [5](./file.md) [6](../doc.md#Intro) [7](missing.md) [8](https://example.com/a b)", {});
      for (const link of el.querySelectorAll("a")) {
        if (link.getAttribute("href") !== "#") throw Error("Unexpected external link");
        link.click();
      }
      render("[x]: file.md '\nfirst\nsecond\n'\n\n[x]", {});
      if (el.querySelector("a")?.title !== "\nfirst\nsecond\n") throw Error("Multiline title lost whitespace");
      const expectedJumps = ["heading", "heading", "heading", "heading", ["./file.md", ""], ["../doc.md", "intro"], ["missing.md", ""]];
      if (JSON.stringify(jumps) !== JSON.stringify(expectedJumps)) throw Error("Unexpected navigation " + JSON.stringify(jumps));

      const { markdownDiagnostics } = await import("/assets/editor/markdown-hints.js");
      for (const source of ["1~5\n6~10", "**1~5 6~10**", "|a|b|\n|-|-|\n|1~5|6~10|", "> 1~5\n> 6~10"]) {
        render(source, {});
        const marks = markdownDiagnostics(source).filter(h => h.key === "tildeHint");
        if (el.querySelectorAll("del").length !== marks.length) throw Error("Hint mismatch " + source);
      }
      const codeText = html => {
        const template = document.createElement("template");
        template.innerHTML = html;
        return JSON.stringify(Array.from(template.content.querySelectorAll("pre code"), node => node.textContent));
      };
      const norm = (h, ignore) => {
        let t = document.createElement("template");
        t.innerHTML = h;
        let d = t.content;
        d.querySelectorAll(".table-scroll").forEach((x) =>
          x.replaceWith(...x.childNodes),
        );
        for (let e of d.querySelectorAll("*")) {
          for (let a of e.getAttributeNames())
            if (
              ![
                "align",
                "checked",
                "disabled",
                "type",
                "start",
                "href",
                "title",
                "src",
                "alt",
                "class",
              ].includes(a) ||
              (ignore && a === "href")
            )
              e.removeAttribute(a);
          for (let a of [...e.attributes].sort((a, b) =>
            a.name.localeCompare(b.name),
          )) {
            e.removeAttribute(a.name);
            e.setAttribute(
              a.name,
              ["checked", "disabled"].includes(a.name) ? "" : a.value,
            );
          }
        }
        return t.innerHTML
          .trim()
          .replace(/>\n+</g, "><")
          .replace(/\n<\/code>/g, "</code>");
      };

      return inputs.map(([id, source, expected]) => {
        render(source, {});
        const actual = el.innerHTML;
        if (codeText(actual) !== codeText(expected)) throw Error("Code text changed in " + id);
        if (
          el.querySelector("script, iframe, img, [onclick], [onerror], [src]")
        )
          throw Error("Unexpected active content in " + id);
        const a = norm(actual),
          b = norm(expected);
        return [
          id,
          a === b
            ? "match"
            : norm(actual, true) === norm(expected, true)
              ? "href"
              : "other",
          a,
          b,
        ];
      });
    }, cases);
    if (blocked.length) throw Error("External requests detected");
    const hash = (s) =>
      createHash("sha256").update(s).digest("hex").slice(0, 20);
    const snapshot =
      rows
        .filter((r) => r[1] !== "match")
        .map(([id, type, a, b]) => [id, type, hash(a), hash(b)].join(" "))
        .join("\n") + "\n";
    console.error(
      "GFM 677, href only",
      rows.filter((r) => r[1] === "href").length,
      "other",
      rows.filter((r) => r[1] === "other").length,
    );
    if (process.argv.includes("--print")) process.stdout.write(snapshot);
    else {
      const baseline = readFileSync(
        "tests/gfm-baseline.txt",
        "utf8",
      ).replaceAll("\r\n", "\n");
      if (snapshot !== baseline) {
        const before = new Set(baseline.split("\n")),
          after = new Set(snapshot.split("\n"));
        console.error("Changed examples", [
          ...new Set(
            [...before, ...after]
              .filter((line) => before.has(line) !== after.has(line))
              .map((line) => line.split(" ")[0]),
          ),
        ]);
        process.exitCode = 1;
      }
    }
  } finally {
    server.kill();
    await browser?.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
