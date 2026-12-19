import test from "node:test";
import assert from "node:assert/strict";
import { saveFile } from "../src/filesystem/file-save.js";

test("approval for one disk version cannot overwrite a newer external save", async () => {
  let disk = "first";
  let prompts = 0;
  const handle = {
    getFile: async () => new File([disk], "a.txt"),
    createWritable: () => assert.fail("unexpected write")
  };
  const doc = { name: "a.txt", handle, state: { doc: "local" }, original: "local",
    bytes: new TextEncoder().encode("local") };
  const dialogs = { confirm: async () => { disk = "second"; return ++prompts === 1; } };
  await saveFile({ doc, dialogs });
  assert.equal(prompts, 2);
});

test("save copy cannot silently replace the conflicting original", async () => {
  const handle = { isSameEntry: async () => true };
  const doc = { name: "a.txt", handle, conflict: "externalChange", state: { doc: "local" }, original: "local" };
  globalThis.window = globalThis;
  globalThis.showSaveFilePicker = async () => handle;
  try {
    await assert.rejects(saveFile({ doc, as: true }), /differentCopy/);
  } finally {
    delete globalThis.showSaveFilePicker;
    delete globalThis.window;
  }
});
