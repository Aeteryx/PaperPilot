// Isolated Edge profile and a synthetic OPFS workspace. No user files.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { resolve, join } = require("node:path");
const { spawn } = require("node:child_process");
const { mkdirSync } = require("node:fs");
const port = 18691,
  origin = "http://127.0.0.1:" + port + "/";
const server = spawn(
  process.execPath,
  [resolve(process.argv[2] || "dist", "start.mjs"), String(port)],
  { stdio: ["ignore", "pipe", "inherit"] },
);
const stress = process.argv.includes("--performance");
const out = process.env.PP_SCREENSHOTS;
async function main() {
  const [start] = await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Server stopped");
    }),
  ]);
  assert(start.toString().includes(origin));
  const b = await chromium.launch({
    channel: process.env.GFM_BROWSER || "msedge",
    headless: true,
  });
  const p = await b.newPage({
    viewport: { width: 1440, height: 860 },
    locale: "en-US",
  });
  p.setDefaultTimeout(stress ? 90000 : 12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) => {
    if (r.request().url().startsWith(origin)) return r.continue();
    errors.push(r.request().url());
    return r.abort();
  });
  try {
    await p.addInitScript(() => {
      window.showDirectoryPicker = async () => navigator.storage.getDirectory();
    });
    await p.goto(origin);
    await p.waitForSelector("#locale span:not(:empty)");
    const wait = (ms = 320) => p.waitForTimeout(ms);
    async function click(s) {
      await p.click(s);
      await wait();
    }
    async function open(name) {
      await p
        .locator('[data-path="' + name + '"]')
        .first()
        .click();
      await p.waitForFunction(
        (n) =>
          document.querySelector('dialog[open] [data-choice="open"]') ||
          document.querySelector(".tab-open[aria-selected=true] .tab-name")
            ?.textContent === n,
        name,
      );
      const yes = p.locator('dialog[open] [data-choice="open"]');
      if (await yes.count()) await yes.click();
      await p.waitForFunction(
        (n) =>
          document.querySelector(".tab-open[aria-selected=true] .tab-name")
            ?.textContent === n &&
          document.querySelector("#preview").childElementCount &&
          !document.querySelector("#preview").dataset.invalid,
        name,
      );
      await wait();
    }
    const report = () =>
      p.evaluate(() =>
        [".cm-scroller", "#preview"].map((s) => {
          let e = document.querySelector(s);
          return [e.scrollTop, e.scrollHeight - e.clientHeight];
        }),
      );
    async function move(s, f) {
      await p
        .locator(s)
        .evaluate(
          (e, f) => (e.scrollTop = f * (e.scrollHeight - e.clientHeight)),
          f,
        );
      await wait();
      return report();
    }
    if (stress) {
      await performanceRun({ p, open, move, wait, click });
      assert.deepEqual(errors, []);
      return;
    }
    await p.evaluate(async () => {
      const root = await navigator.storage.getDirectory(),
        list = Array.from({ length: 90 }, (_, i) => i);
      const md = list
        .map((i) => "## Heading " + i + "\n\nThis is a paragraph " + i + ".\n")
        .join("\n");
      const tick = String.fromCharCode(96);
      const files = {
        "delayed.md": "![picture](delayed.png)\n\n" + md,
        "deep.json": JSON.stringify(
          list.map((i) => ({ nested: { value: i } })),
          null,
          2,
        ),
        "delayed.png": await new Promise((r) =>
          document.createElement("canvas").toBlob(r),
        ),
        "inline.md": "Call " + tick + "getUserInfo()",
        "visual.md":
          "## 中文 日本語 English\n\n1~5 and 6~10\n\nText " +
          tick +
          "sample" +
          tick +
          " [link](#中文-日本語-english) ~~removed~~\n\n> quote\n> - nested\n>   - child\n\n|A|B|\n|:-|-:|\n|甲|あ|\n\n~~~js\nconst x = 1\n~~~",
        "mapping.md":
          "## Start\n\n![picture](a&b.png)\n\n|a|b|\n|-|-|\n" +
          list.map((i) => "|row-" + i + "|cell|\n").join("") +
          "\n~~~\n" +
          list.map((i) => "code-" + i + "\n").join("") +
          "~~~\n\n" +
          md,
        "long.md": "|A|B|\n|-|-|\n" + "|1~5|6~10|\n".repeat(5000) + "tail",
        "test.md":
          '1~5 abc 6~10\n\n| A | B |\n|:---:|---:|\n|1|2|\nplain\n\n[link](next.md#heading-40) [hello](Heading 45) test@example.org\n\n![*ok* &amp; more](a&amp;b.png) <img src="https://example.org/leak"> [blocked](javascript:alert%281%29)\n\n ![bad](https://example.org/pic.jpg)\n\n' +
          md,
        "next.md": md,
        "data.json": JSON.stringify(
          list.map((i) => ({ a: i })),
          null,
          2,
        ),
        "data.xml":
          "<root>\n" +
          list.map((i) => "<b>" + i + "</b>").join("\n") +
          "\n</root>",
        "data.yaml": list.map((i) => "key" + i + ": " + i).join("\n"),
        "data.svg":
          '<svg xmlns="http://www.w3.org/2000/svg" height="3000" width="300">\n' +
          list.map((i) => '<circle r="2" cy="' + i + '"/>').join("\n") +
          "</svg>",
        "a&b.png": await new Promise((r) =>
          document.createElement("canvas").toBlob(r),
        ),
      };
      for (const [name, text] of Object.entries(files)) {
        let h = await root.getFileHandle(name, { create: true }),
          w = await h.createWritable();
        await w.write(text);
        await w.close();
      }
    });
    await click("#folder");
    await open("test.md");
    assert.equal(await p.locator(".local-image").count(), 1);
    assert.equal(
      await p
        .locator("#preview th")
        .first()
        .evaluate((e) => getComputedStyle(e).textAlign.includes("center")),
      true,
    );
    assert.equal(
      await p.locator(".local-image").getAttribute("alt"),
      "ok & more",
    );
    assert.equal(await p.locator('#preview a[href^="javascript:"]').count(), 0);
    assert.equal(await p.locator(".cm-md-hint").count(), 2);
    await p.locator(".cm-md-hint").first().hover();
    await p.waitForSelector(".cm-md-help");
    console.log(await p.innerText(".cm-md-help"));
    await click(".cm-md-help button");
    assert.equal(await p.locator("#preview del").count(), 0);
    await click("#wrapMarkdown");
    await click("#wrapMarkdown");
    await click('#preview a:text("link")');
    assert((await report())[1][0] > 500);
    await click("#editZoom button:last-child");
    await click("#previewZoom button:first-child");
    await p.locator("#previewDivider").press("ArrowLeft");
    await wait();
    await move("#preview", 0.7);
    for (let name of [
      "next.md",
      "data.json",
      "data.xml",
      "data.yaml",
      "data.svg",
    ]) {
      await open(name);
      if (name != "next.md") assert((await report())[0][0] < 10);
      if (name.endsWith("json")) {
        await p.locator("#preview summary").nth(2).click();
        await wait();
        const count = await p.locator("#preview details[open]").count();
        await move(".cm-scroller", 0.25);
        assert.equal(count, await p.locator("#preview details[open]").count());
        await p.locator(".cm-content").focus();
        await p.keyboard.press("Control+End");
        await p.keyboard.insertText("!");
        await wait();
        assert(await p.isDisabled("#syncScroll"));
        await p.keyboard.press("Backspace");
        await wait();
        assert(!(await p.isDisabled("#syncScroll")));
      }
      if (name.endsWith("svg")) await click("#syncScroll");
      const a = await move(".cm-scroller", 0.48);
      const c = await move("#preview", 0.8);
      assert(a[1][0] > 0 && c[0][0] > a[0][0]);
      const unchanged = (await report())[0][0];
      await click("#previewZoom button:last-child");
      assert.equal((await report())[0][0], unchanged);
      const previewTop = (await report())[1][0];
      await click("#editZoom button:last-child");
      assert.equal((await report())[1][0], previewTop);
      await click("#previewZoom button:nth-child(2)");
      await click("#editZoom button:nth-child(2)");
      await click("#syncScroll");
      const beforeOff = (await report())[0][0];
      const d = await move("#preview", 0.1);
      assert.equal(beforeOff, d[0][0]);
      await click("#layoutToggle");
      assert(!(await p.isVisible("#syncScroll")));
      await click("#layoutToggle");
    }
    await open("long.md");
    await p.locator(".cm-content").focus();
    await p.keyboard.press("Control+End");
    await p.waitForTimeout(1000);
    await p
      .locator(".cm-line")
      .filter({ hasText: "tail" })
      .locator(".cm-md-hint")
      .hover();
    await p.waitForSelector(".cm-md-help");
    console.log(await p.innerText(".cm-md-help"));
    await click(".cm-md-help button");
    await p.waitForTimeout(800);
    assert.equal(await p.locator("#preview tbody tr").count(), 5000);
    assert.equal(await p.locator("#preview p").last().innerText(), "tail");
    console.log("5000 rows fixed");
    await open("inline.md");
    for (const [choice, expected] of [
      [0, "getUserInfo()"],
      [1, null],
      [2, null],
    ]) {
      await p.locator(".cm-md-hint").first().hover();
      await p.locator(".cm-md-help button").nth(choice).click();
      await wait();
      assert.equal(await p.locator("#preview code").count(), expected ? 1 : 0);
      if (expected) assert.equal(await p.innerText("#preview code"), expected);
      assert.equal(await p.locator(".cm-md-hint").count(), 0);
      if (choice !== 2) {
        await p.keyboard.press("Control+z");
        await wait();
      }
    }
    await open("visual.md");
    if (out) mkdirSync(out, { recursive: true });
    const colors = [];
    for (const theme of ["light", "dark"]) {
      if ((await p.getAttribute("html", "data-theme")) !== theme)
        await click("#theme");
      await p.locator(".cm-md-hint").hover();
      await p.waitForSelector(".cm-md-help");
      const palette = await p.evaluate(() => {
        const css = (s) => getComputedStyle(document.querySelector(s));
        const checks = [
          css("#preview del").textDecorationLine.includes("line-through"),
          css("#preview p code").backgroundColor !==
            css("#preview").backgroundColor,
          parseFloat(css("#preview blockquote").borderInlineStartWidth) > 0,
          parseFloat(css("#preview th").borderTopWidth) > 0,
          css("#preview th").textAlign.includes("left"),
          css(".cm-md-hint").textDecorationStyle === "wavy",
          css("#preview a").color !== css("#preview").color,
          css(".cm-md-help").color !== css(".cm-md-help").backgroundColor,
          document
            .querySelector("#preview")
            .textContent.includes("中文 日本語 English"),
          css(".cm-content .cm-line span").color !== css(".cm-content").color,
          ...[...document.querySelectorAll("#preview li")].map(
            (el) => el.clientWidth > 0,
          ),
        ];
        if (checks.includes(false))
          throw Error("Theme checks failed " + checks);
        return [css("#preview").backgroundColor, css("#preview").color];
      });
      colors.push(palette);
      if (out) await p.screenshot({ path: join(out, theme + ".png") });
      await p.mouse.move(0, 0);
      await click("#editZoom button:last-child");
      await click("#previewZoom button:last-child");
      if (out) await p.screenshot({ path: join(out, theme + "-110.png") });
      await click("#editZoom button:nth-child(2)");
      await click("#previewZoom button:nth-child(2)");
    }
    assert.notDeepEqual(colors[0], colors[1]);
    console.log("Theme checks passed", colors);
    // P2-04. Gate a single image read to measure the same heading before and
    // after the browser knows its dimensions. The override lives in this page only.
    await p.evaluate(() => {
      const original = FileSystemFileHandle.prototype.getFile;
      const pending = new Promise((resolve) => (window.releaseImage = resolve));
      FileSystemFileHandle.prototype.getFile = async function () {
        if (this.name === "delayed.png") await pending;
        return original.call(this);
      };
    });
    await open("delayed.md");
    if ((await p.getAttribute("#syncScroll", "aria-pressed")) !== "true")
      await click("#syncScroll");
    await move(".cm-scroller", 0.48);
    const anchor = () =>
      p.evaluate(() => {
        const top = document
          .querySelector("#preview")
          .getBoundingClientRect().top;
        return [...document.querySelectorAll("#preview h2")].find(
          (n) => n.getBoundingClientRect().top >= top,
        )?.textContent;
      });
    const beforeImage = await anchor();
    assert(beforeImage);
    await p.evaluate(() => window.releaseImage());
    await p.waitForSelector("#preview img.local-image");
    await wait();
    assert.equal(await anchor(), beforeImage);
    await open("deep.json");
    if ((await p.getAttribute("#syncScroll", "aria-pressed")) !== "true")
      await click("#syncScroll");
    const parent = p.locator("#preview details").nth(15);
    await parent.locator(":scope > summary").click();
    await parent.locator("details summary").first().click();
    await wait();
    assert.equal(await parent.locator("details[open]").count(), 1);
    await parent.locator(":scope > summary").click();
    await wait();
    await move(".cm-scroller", 0.55);
    assert.equal(await parent.getAttribute("open"), null);
    await parent.locator(":scope > summary").click();
    await wait();
    assert.equal(await parent.locator("details[open]").count(), 1);
    await open("mapping.md");
    if ((await p.getAttribute("#syncScroll", "aria-pressed")) !== "true")
      await click("#syncScroll");
    await p.waitForSelector("#preview img.local-image");
    for (const scale of [100, 110]) {
      if (scale === 110) await click("#previewZoom button:last-child");
      for (const target of ["row-45", "code-45", "Heading 45"]) {
        await p.evaluate((target) => {
          const preview = document.querySelector("#preview");
          const range = document.createRange();
          const walk = document.createTreeWalker(preview, NodeFilter.SHOW_TEXT);
          while (walk.nextNode()) {
            const node = walk.currentNode,
              offset = node.data.indexOf(target);
            if (offset < 0) continue;
            range.setStart(node, offset);
            range.setEnd(node, offset + target.length);
            preview.scrollTop +=
              range.getBoundingClientRect().top -
              preview.getBoundingClientRect().top -
              72;
            return;
          }
          throw Error(target);
        }, target);
        await wait(500);
        const delta = await p.evaluate((target) => {
          const line = [...document.querySelectorAll(".cm-line")].find((l) =>
            l.textContent.includes(target),
          );
          return line
            ? Math.round(
                line.getBoundingClientRect().top -
                  document.querySelector(".cm-scroller").getBoundingClientRect()
                    .top -
                  72,
              )
            : null;
        }, target);
        console.log("Position error in px", scale, target, delta);
        assert(delta !== null && Math.abs(delta) < 30);
      }
    }
    await p.evaluate(async () => {
      for (const f of [0.2, 0.8, 0.35, 0.9, 0.4]) {
        const e = document.querySelector(".cm-scroller");
        e.scrollTop = f * (e.scrollHeight - e.clientHeight);
        await new Promise(requestAnimationFrame);
      }
    });
    await wait();
    const settled = await report();
    assert(settled[1][0] > 0);
    await wait();
    assert.deepEqual(await report(), settled);
    assert.deepEqual(errors, []);
    console.log("All UI checks passed");
  } finally {
    await b.close();
  }
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.kill());

// P2-03. This is a benchmark, not a hardware-dependent pass/fail time budget.
async function performanceRun({ p, open, move, wait, click }) {
  const names = await p.evaluate(async () => {
    const root = await navigator.storage.getDirectory(),
      names = [];
    async function add(name, data) {
      const h = await root.getFileHandle(name, { create: true }),
        w = await h.createWritable();
      await w.write(data);
      await w.close();
      names.push(name);
    }
    for (const n of [10000, 50000, 100000]) {
      const unit =
        [
          "## Header",
          "",
          "Text with **bold** and ~strike~",
          ...Array(96).fill("Plain text for measuring reflow."),
          "",
        ].join("\n") + "\n";
      await add("lines" + n + ".md", unit.repeat(n / 100));
    }
    for (const n of [5000, 10000])
      await add("rows" + n + ".md", "|A|B|\n|-|-|\n" + "|one|two|\n".repeat(n));
    for (const n of [1, 5, 10]) {
      const size = n * 1024 * 1024,
        value = "a".repeat(1024);
      await add(
        "array" + n + ".json",
        "[\n" + ('"' + value + '",\n').repeat(Math.ceil(size / 1028)) + "0\n]",
      );
      await add(
        "nodes" + n + ".xml",
        "<root>\n" +
          ("<item>" + value + "</item>\n").repeat(Math.ceil(size / 1038)) +
          "</root>",
      );
    }
    const c = document.createElement("canvas");
    c.width = 300;
    c.height = 120;
    await add("asset.png", await new Promise((r) => c.toBlob(r)));
    names.pop();
    for (const n of [50, 100])
      await add("images" + n + ".md", "![sample](asset.png)\n\n".repeat(n));
    for (let n = names.length; n < 30; n++)
      await add("tab" + n + ".md", "## Header\n\nText");
    return names;
  });
  await click("#folder");
  const session = await p.context().newCDPSession(p);
  await session.send("Performance.enable");
  async function heap() {
    const r = await session.send("Performance.getMetrics");
    return Math.round(
      r.metrics.find((m) => m.name === "JSHeapUsedSize").value / 1048576,
    );
  }
  for (const [i, name] of names.entries()) {
    const begin = Date.now();
    await open(name);
    if (name.startsWith("images"))
      await p.waitForFunction(
        (n) =>
          document.querySelectorAll("#preview img.local-image").length === n,
        parseInt(name.slice(6)),
      );
    const openMs = Date.now() - begin;
    if (!name.startsWith("tab")) {
      const rows = await p.evaluate(
        () => document.querySelectorAll("#preview tbody tr").length,
      );
      if (name.startsWith("rows")) assert.equal(rows, parseInt(name.slice(4)));
      const scroll = await p.evaluate(async () => {
        const el = document.querySelector(".cm-scroller"),
          start = performance.now();
        for (let i = 1; i <= 12; i++) {
          el.scrollTop = ((el.scrollHeight - el.clientHeight) * i) / 12;
          await new Promise(requestAnimationFrame);
        }
        return Math.round(performance.now() - start);
      });
      await wait();
      const a = await move("#preview", 0.25);
      assert(a[0][1] > 0 && a[1][1] > 0);
      // Whitespace at the beginning is valid in each of the generated formats.
      await p.locator(".cm-content").focus();
      await p.keyboard.press("Control+Home");
      await wait();
      await p.evaluate(() => {
        window.previousPreview = document.querySelector("#preview").firstChild;
      });
      const t = Date.now();
      await p.keyboard.insertText(" ");
      await p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
          ),
      );
      const input = Date.now() - t;
      await p.waitForFunction(() => {
        const preview = document.querySelector("#preview");
        return preview.childElementCount && !preview.dataset.invalid &&
          preview.firstChild !== window.previousPreview;
      });
      const previewMs = Date.now() - t;
      await p.evaluate(() => { delete window.previousPreview; });
      await p.keyboard.press("Control+z");
      await wait(500);
      console.log(name, {
        openMs,
        scrollMs: scroll,
        inputMs: input,
        previewMs,
        heapMiB: await heap(),
      });
    }
    if ([10, 20, 30].includes(i + 1)) {
      assert.equal(await p.locator("#tabs .tab").count(), i + 1);
      console.log(i + 1, "tabs", await heap(), "MiB");
    }
  }
}
