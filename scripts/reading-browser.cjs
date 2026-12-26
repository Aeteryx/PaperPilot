// Regression checks for per-tab reading positions. Only an isolated OPFS is used.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { resolve } = require("node:path");
const server = spawn(process.execPath, [
  resolve(process.argv[2] || "dist", "start.mjs"),
  "18779",
]);
async function main() {
  await once(server.stdout, "data");
  const browser = await chromium.launch({
    channel: process.env.GFM_BROWSER || "msedge",
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      locale: "en-US",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(5000);
    await p.addInitScript(() => {
      window.showDirectoryPicker = async () => navigator.storage.getDirectory();
    });
    await p.goto("http://127.0.0.1:18779/");
    await p.waitForSelector("#locale span:not(:empty)");
    await p.evaluate(async () => {
      const folder = await showDirectoryPicker();
      const rows = Array.from(
        { length: 1000 },
        (_, i) =>
          "## Note " + i + "\n\n" + "sample text ".repeat(1 + (i % 9)) + "\n",
      ).join("\n");
      const long = "abcdef 0123456789 ".repeat(60);
      const files = {
        "code.md":
          "```\n" +
          Array.from({ length: 900 }, (_, i) => "row-" + i).join("\n") +
          "\n```",
        "a.md": rows,
        "b.md": rows,
        "a.txt": rows,
        "b.txt": rows,
        "wide.md": "```\n" + long + "\n```\n\n" + rows,
        "tree.json": JSON.stringify(
          { list: Array.from({ length: 160 }, (_, i) => ({ i })) },
          null,
          2,
        ),
        "tree.xml": "<a><b><c><d>text</d></c></b></a>",
        "tree.yaml": "a:\n  b:\n    c:\n      d: text",
        "late.md": "![test](late.png)\n\n" + rows,
      };
      const canvas = document.createElement("canvas");
      canvas.height = 450;
      files["late.png"] = await new Promise((resolve) =>
        canvas.toBlob(resolve),
      );
      for (const [name, text] of Object.entries(files)) {
        const w = await (
          await folder.getFileHandle(name, { create: true })
        ).createWritable();
        await w.write(text);
        await w.close();
      }
    });
    const wait = (ms = 290) => p.waitForTimeout(ms);
    async function click(selector) {
      await p.click(selector);
      await wait();
    }
    const open = (name) => click('[data-path="' + name + '"]');
    async function tab(name, ms) {
      await p
        .locator(".tab-open")
        .filter({ hasText: name })
        .evaluate((el) => el.click());
      await wait(ms);
    }
    const report = () =>
      p.evaluate(() => {
        const ed = document.querySelector(".cm-scroller"),
          pr = document.querySelector("#preview");
        const line = [
          ...ed.querySelectorAll(".cm-lineNumbers .cm-gutterElement"),
        ].find(
          (n) =>
            n.clientHeight &&
            n.getBoundingClientRect().top >= ed.getBoundingClientRect().top,
        );
        const heading = [...pr.querySelectorAll("h2")].find(
          (n) =>
            n.getBoundingClientRect().top >= pr.getBoundingClientRect().top,
        );
        return {
          line: Number(line?.textContent),
          left: ed.scrollLeft,
          heading: heading?.textContent,
          offset:
            heading?.getBoundingClientRect().top -
            pr.getBoundingClientRect().top,
          top: pr.scrollTop,
        };
      });
    async function move(y, preview) {
      await p.evaluate(
        ([y, v]) => {
          document.querySelector(".cm-scroller").scrollTop = y;
          if (v) document.querySelector("#preview").scrollTop = v;
        },
        [y, preview],
      );
      await wait();
      return report();
    }
    async function check(saved, tolerance = 0) {
      const current = await report();
      assert(
        Math.abs(current.line - saved.line) <= tolerance,
        JSON.stringify({ current, saved }),
      );
      assert.equal(current.heading, saved.heading);
      assert(
        Math.abs(current.top - saved.top) <= 1,
        JSON.stringify({ current, saved }),
      );
    }
    await click("#folder");
    for (const name of ["b.txt", "a.txt", "b.md", "a.md"]) await open(name);
    for (const kind of ["txt", "on", "off"]) {
      const ext = kind === "txt" ? "txt" : "md",
        a = "a." + ext,
        b = "b." + ext;
      await tab(a);
      if (kind === "off") await click("#syncScroll");
      const saved = await move(26500, kind === "off" ? 12345 : 0);
      assert(saved.line > 500);
      if (ext === "md") assert(saved.heading);
      await tab(b);
      const other = await move(7800, kind === "off" ? 3300 : 0);
      for (let i = 0; i < 3; i++) {
        await tab(a);
        await check(saved);
        await tab(b);
        await check(other);
      }
      await tab(a, 25);
      await tab(b, 25);
      await tab(a);
      await check(saved);
      await tab(b);
      await check(other);
      console.log("01 02 04 05 06", kind, saved);
    }
    await open("wide.md");
    await click("#wrapMarkdown");
    await p.evaluate(() => {
      document.querySelector(".cm-scroller").scrollLeft = 312;
      document.querySelector("#preview pre").scrollLeft = 270;
    });
    await tab("a.md");
    await tab("wide.md");
    assert.equal((await report()).left, 312);
    assert.equal(
      await p.locator("#preview pre").evaluate((e) => e.scrollLeft),
      270,
    );
    console.log("03 horizontal");
    await click("#wrapMarkdown");
    await tab("a.md");
    await p.locator(".cm-content").focus();
    await p.keyboard.press("Control+Home");
    await p.keyboard.press("Shift+End");
    await wait();
    const selected = await p.evaluate(() => getSelection().toString());
    assert(selected.includes("Note 0"));
    await tab("b.md");
    await tab("a.md");
    await p.locator(".cm-content").focus();
    assert.equal(await p.evaluate(() => getSelection().toString()), selected);
    console.log("07 selection");
    const base = await move(18000, 15240);
    await click("#layoutToggle");
    assert(Math.abs((await report()).line - base.line) <= 1);
    await click("#layoutToggle");
    await check(base, 1);
    console.log("08 layout");
    await click("#wrapMarkdown");
    await check(base, 1);
    await click("#wrapMarkdown");
    await check(base, 1);
    console.log("09 wrap");
    await click("#editZoom button:last-child");
    await check(base, 1);
    await click("#previewZoom button:last-child");
    assert.equal((await report()).heading, base.heading);
    await click("#previewZoom button:nth-child(2)");
    await click("#editZoom button:nth-child(2)");
    await check(base, 1);
    await open("code.md");
    await move(4800, 6400);
    const codeLine = () =>
      p.evaluate(() => {
        const pane = document.querySelector("#preview");
        const el = pane.querySelector("pre");
        const h = parseFloat(getComputedStyle(el).lineHeight);
        return (
          (pane.getBoundingClientRect().top - el.getBoundingClientRect().top) /
          h
        );
      });
    const row = await codeLine();
    await click("#previewZoom button:last-child");
    assert(row > 100 && Math.abs((await codeLine()) - row) < 1);
    await click("#previewZoom button:nth-child(2)");
    console.log("10 zoom");
    for (const name of ["tree.json", "tree.xml", "tree.yaml"]) {
      await open(name);
      await click("#preview details:not([open]) > summary");
      if (name.endsWith("json")) await click("#preview button");
      await click("#preview details:not([open]) > summary");
      const count = await p.locator("#preview details").count();
      assert.equal(await p.locator("#preview details[open]").count(), 3);
      await tab("a.md");
      await tab(name);
      assert.equal(await p.locator("#preview details[open]").count(), 3);
      assert.equal(await p.locator("#preview details").count(), count);
      console.log("11", name, count);
    }
    await p.evaluate(() => {
      const original = FileSystemFileHandle.prototype.getFile;
      const pending = new Promise((resolve) => (window.releaseImage = resolve));
      FileSystemFileHandle.prototype.getFile = async function () {
        if (this.name === "late.png") await pending;
        return original.call(this);
      };
    });
    await open("late.md");
    const late = await move(6000, 12400);
    await p.evaluate(() => window.releaseImage());
    await p.waitForSelector("#preview img.local-image");
    await wait();
    assert.equal((await report()).heading, late.heading);
    console.log("12 image");
    await tab("a.md");
    const before = await report();
    await click("#theme");
    await check(before);
    await p.evaluate(() => {
      const style = document.createElement("style");
      style.textContent =
        "html:lang(ja) .cm-editor .cm-scroller{font:16px/1.8 Consolas} html:lang(ja) #preview{font-family:serif}";
      document.head.append(style);
      Object.defineProperty(navigator, "language", {
        value: "ja-JP",
        configurable: true,
      });
      dispatchEvent(new Event("languagechange"));
    });
    await wait();
    assert(Math.abs((await report()).line - before.line) <= 1);
    assert.equal((await report()).heading, before.heading);
    console.log("13 theme and font");
    await tab("tree.json");
    await tab("a.md");
    const restored = await move(16800, 10765);
    await wait(420);
    await p.reload();
    await p.waitForSelector("#preview h2");
    await wait();
    const after = await report();
    console.log("Changed font on reload", restored, after);
    assert(Math.abs(after.line - restored.line) <= 1);
    assert.equal(after.heading, restored.heading);
    assert(Math.abs(after.offset - restored.offset) < 12);
    await tab("tree.json");
    assert.equal(await p.locator("#preview details[open]").count(), 3);
    await tab("a.md");
    await check(after, 1);
    const unchanged = await move(15300, 7200);
    await p.reload();
    await p.waitForSelector("#preview h2");
    await wait();
    await check(unchanged, 1);
    await p.evaluate(async () => {
      const handle = await (await showDirectoryPicker()).getFileHandle("b.md");
      const writer = await handle.createWritable();
      await writer.write("# Changed on disk\n");
      await writer.close();
    });
    await p.reload();
    await p.waitForSelector("#preview h2");
    await wait();
    await check(unchanged, 1);
    await tab("b.md");
    assert.equal((await report()).line, 1);
    assert.equal(await p.locator("#preview h1").innerText(), "Changed on disk");
    console.log("14 reload and changed disk version");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.kill());
