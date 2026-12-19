import test from "node:test";
import assert from "node:assert/strict";
import { saveFile } from "../src/filesystem/file-save.js";
import { decode, encode, fileEncodings, maxFileBytes } from "../src/filesystem/encoding.js";

function fixture(fault) {
  let disk = new TextEncoder().encode("abc\r\ndef\n");
  const state = { writers: 0, aborted: false, disk: () => disk };
  const handle = {
    name: "demo",
    getFile: async () => new File([disk], "demo"),
    async createWritable() {
      state.writers++;
      let pending;
      return {
        async write(bytes) {
          pending = bytes;
          if (fault === "race") disk = Uint8Array.of(65);
          if (fault === "write") throw new Error("write failed");
        },
        async abort() { state.aborted = true; },
        async close() { disk = fault === "truncate" ? pending.slice(1) : pending; }
      };
    }
  };
  const format = decode(disk);
  state.doc = { handle, bytes: disk, original: format.text, format, state: { doc: format.text + "😀" } };
  state.workspace = { relativePath: async () => handle.name };
  return state;
}

test("all codec options preserve empty files, mixed separators and BOM", () => {
  assert.equal(fileEncodings.length, 16);
  for (const format of fileEncodings) {
    assert.deepEqual([...encode("", format)], format.bom);
    const endings = ["\n", "\r\n", "\r"];
    const bytes = encode("x\ny\nz\n", { ...format, endings });
    const result = decode(bytes, format.encoding);
    assert.deepEqual(result.endings, endings);
    assert.deepEqual(result.bom, format.bom);
    assert.deepEqual(encode(result.text, result), bytes);
  }
});

test("unsupported character reports code point and position before opening writer", async () => {
  const state = fixture();
  state.target = { encoding: "gbk", bom: [] };
  await assert.rejects(saveFile(state), e => {
    assert.deepEqual(e.character, { char: "😀", code: "U+1F600", line: 3, col: 1, encoding: "GBK" });
    return true;
  });
  assert.equal(state.writers, 0);
  assert.deepEqual(state.disk(), state.doc.bytes);
});

for (const [fault, problem] of [["write", /write failed/], ["race", /externalChange/], ["truncate", /verifyFailed/]]) {
  test("failed conversion preserves editor state: " + fault, async () => {
    const state = fixture(fault);
    state.target = { encoding: "utf-16be", bom: [254, 255] };
    await assert.rejects(saveFile(state), problem);
    assert.equal(state.doc.format.encoding, "utf-8");
    assert.equal(state.doc.original, "abc\ndef\n");
    assert.equal(state.doc.state.doc, "abc\ndef\n😀");
    if (fault !== "truncate") assert.ok(state.aborted);
    if (fault === "race") assert.deepEqual([...state.disk()], [65]);
  });
}

test("unchanged files retain original bytes, explicit conversion still writes", async () => {
  const state = fixture();
  state.doc.state.doc = state.doc.original;
  const original = state.doc.bytes;
  await saveFile(state);
  assert.equal(state.disk(), original);
  state.target = { encoding: "utf-16le", bom: [255, 254] };
  await saveFile(state);
  assert.equal(decode(state.disk()).encoding, "utf-16le");
  assert.equal(decode(state.disk()).text, state.doc.original);
});

test("never merge two line breaks or accept GB18030 extensions as GBK", () => {
  assert.throws(() => encode("\n\n", { encoding: "utf-8", endings: ["\r", "\n"] }), /invalidEncoding/);
  assert.throws(() => decode(encode("😀", { encoding: "gb18030" }), "gbk"), /invalidEncoding/);
  assert.throws(() => encode("€", { encoding: "iso-8859-1" }), /invalidEncoding/);
});

test("UTF-16 expansion including BOM is checked before opening a writer", async () => {
  const state = fixture();
  const text = "A".repeat(maxFileBytes / 2);
  state.doc.state.doc = text;
  state.target = { encoding: "utf-16le", bom: [255, 254] };
  await assert.rejects(saveFile(state), /saveTooLarge/);
  assert.equal(state.writers, 0);
  assert.equal(state.doc.state.doc, text);
  assert.deepEqual(state.disk(), state.doc.bytes);
  assert.equal(state.doc.format.encoding, "utf-8");
});

test("real save path preserves GB18030 U+FFFD and mixed EOL across conversions", async () => {
  const state = fixture();
  state.doc.state.doc = "甲\n\ufffd\n😀";
  state.target = { encoding: "gb18030", bom: [] };
  await saveFile(state);
  assert.deepEqual([...state.disk().slice(2, 9)], [13, 10, 132, 49, 164, 55, 10]);
  const first = state.disk().slice();
  state.target = { encoding: "utf-16be", bom: [254, 255] };
  await saveFile(state);
  assert.equal(decode(state.disk()).text, "甲\n\ufffd\n😀");
  state.target = { encoding: "gb18030", bom: [] };
  await saveFile(state);
  assert.deepEqual(state.disk(), first);
});
