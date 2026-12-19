import test from "node:test";
import assert from "node:assert/strict";
import { checkDocument } from "../src/filesystem/monitor.js";

function sample() {
  const doc = { bytes: Uint8Array.of(1), handle: { getFile: async () => doc.disk } };
  doc.disk = new File([doc.bytes], "file", { lastModified: 1 });
  return doc;
}

test("same-size external edits, unchanged timestamps on focus, and disk revert", async () => {
  const doc = sample();
  assert.equal(await checkDocument(doc), false);
  doc.disk = new File(["b"], "file", { lastModified: 1 });
  assert.equal(await checkDocument(doc, true), true);
  assert.equal(doc.conflict, "externalChange");
  assert.equal(await checkDocument(doc), false);
  doc.disk = new File([doc.bytes], "file", { lastModified: 2 });
  assert.equal(await checkDocument(doc), true);
  assert.equal(doc.conflict, false);
});

test("an in-flight check cannot flag a newer save", async () => {
  const doc = sample();
  doc.disk = new File(["x"], "file");
  const pending = checkDocument(doc);
  doc.bytes = new TextEncoder().encode("x");
  assert.equal(await pending, false);
  assert.equal(await checkDocument(doc), false);
  assert.ok(!doc.conflict);
});

test("missing and inaccessible files recover without discarding the buffer", async () => {
  const doc = sample();
  const original = doc.handle.getFile;
  for (const [name, reason] of [["NotFoundError", "externalMissing"], ["NotAllowedError", "externalUnavailable"]]) {
    doc.handle.getFile = async () => { throw new DOMException("", name); };
    assert.equal(await checkDocument(doc), true);
    assert.equal(doc.conflict, reason);
  }
  doc.handle.getFile = original;
  assert.equal(await checkDocument(doc), true);
  assert.equal(doc.conflict, false);
  assert.deepEqual(doc.bytes, Uint8Array.of(1));
});

test("a dismissed disk version stays quiet until content changes again", async () => {
  const doc = sample();
  doc.disk = new File(["a"], "file", { lastModified: 123 });
  assert.ok(await checkDocument(doc));
  doc.acknowledged = doc.diskVersion;
  doc.disk = new File(["a"], "file", { lastModified: 456 });
  assert.equal(await checkDocument(doc), false);
  assert.equal(doc.diskVersion, doc.acknowledged);
  doc.disk = new File(["b"], "file", { lastModified: 456 });
  assert.ok(await checkDocument(doc, true));
  assert.notEqual(doc.diskVersion, doc.acknowledged);
});
