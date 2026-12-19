import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspace, tabsToClose } from "../src/filesystem/workspace.js";

function folder(name) {
  return { kind: "directory", name, async isSameEntry(other) { return other === this; },
    resolve: async handle => handle.parent === name ? [handle.name] : null };
}

function tab(name, parent, modified = true) {
  return { name, handle: parent && { name, parent }, state: { doc: modified ? "edit" : "original" }, original: "original" };
}

function fixture() {
  const documents = [];
  const a = folder("A"), b = folder("B");
  const f = { a, b, documents, prompts: [], saves: [], reads: 0, refreshes: 0, commits: 0 };
  f.workspace = createWorkspace({
    documents, action: fn => fn, dirty: doc => doc.original !== doc.state.doc,
    prepareTree: async directory => {
      f.reads++;
      if (f.failRead === f.reads) throw new Error("unreadable");
      return () => { f.visible = directory; };
    },
    refreshTree: async () => { f.refreshes++; },
    confirmClose: async pending => {
      f.prompts.push(pending);
      f.onPrompt?.();
      return f.choice;
    },
    confirmSwitch: async (_, __, pending) => {
      f.prompts.push(pending);
      f.onPrompt?.();
      return f.choice;
    },
    savePending: async doc => {
      f.saves.push(doc);
      if (f.failSave === doc) return false;
      doc.original = doc.state.doc;
      return true;
    },
    onDirectoryChange() { f.commits++; }
  });
  return f;
}

test("first folder retains member tabs and only prompts for departing edits", async () => {
  const f = fixture();
  const inside = tab("a.md", "A"), other = tab("a.md", "B"), draft = tab("draft");
  f.documents.push(inside, other, draft);
  assert.equal(await f.workspace.adoptDirectory(f.a), false);
  assert.deepEqual(f.prompts[0], [other, draft]);
  assert.equal(f.workspace.root, undefined);
  assert.equal(f.documents.length, 3);
  f.choice = "discardSwitch";
  await f.workspace.adoptDirectory(f.a);
  assert.deepEqual(f.documents, [inside]);
  assert.equal(inside.path, "a.md");
  assert.equal(inside.state.doc, "edit");
});

test("same directory refreshes, different directory with same name closes saved tabs", async () => {
  const f = fixture();
  await f.workspace.adoptDirectory(f.a);
  f.documents.push(tab("saved", "A", false));
  await f.workspace.adoptDirectory({ isSameEntry: async root => root === f.a });
  assert.equal(f.refreshes, 1);
  assert.equal(f.documents.length, 1);
  await f.workspace.adoptDirectory(folder("A"));
  assert.equal(f.documents.length, 0);
  assert.equal(f.prompts.length, 0);
});

test("failure partway through save all retains the workspace and every tab", async () => {
  const f = fixture();
  await f.workspace.adoptDirectory(f.a);
  const one = tab("1", "A"), two = tab("2"), three = tab("3", "A");
  f.documents.push(one, two, three);
  f.choice = "saveAll";
  f.failSave = two;
  assert.equal(await f.workspace.adoptDirectory(f.b), false);
  assert.deepEqual(f.saves, [one, two]);
  assert.equal(one.original, "edit");
  assert.equal(two.original, "original");
  assert.equal(f.workspace.root, f.a);
  assert.equal(f.visible, f.a);
  assert.deepEqual(f.documents, [one, two, three]);
  f.failSave = undefined;
  await f.workspace.adoptDirectory(f.b);
  assert.deepEqual(f.saves, [one, two, two, three]);
  assert.equal(f.visible, f.b);
  assert.equal(f.documents.length, 0);
});

for (const read of [2, 3]) test("unreadable directory leaves current state intact, read " + read, async () => {
  const f = fixture();
  await f.workspace.adoptDirectory(f.a);
  const doc = tab("1", "A");
  f.documents.push(doc);
  f.failRead = read;
  f.choice = "discardSwitch";
  await assert.rejects(f.workspace.adoptDirectory(f.b), /unreadable/);
  assert.equal(f.visible, f.a);
  assert.equal(f.workspace.root, f.a);
  assert.equal(f.prompts.length, read - 2);
  assert.deepEqual(f.documents, [doc]);
});

test("discard approval does not cover new edits", async () => {
  const f = fixture();
  await f.workspace.adoptDirectory(f.a);
  const doc = tab("x", "A");
  f.documents.push(doc);
  f.choice = "discardSwitch";
  f.onPrompt = () => { doc.state.doc = "more"; };
  assert.equal(await f.workspace.adoptDirectory(f.b), false);
  assert.equal(f.documents[0].state.doc, "more");
  assert.equal(f.workspace.root, f.a);
});

test("multiple dropped folders are rejected before any switch", async () => {
  const f = fixture();
  let drop;
  globalThis.document = { addEventListener(name, fn) { if (name === "drop") drop = fn; } };
  try {
    f.workspace.bindDrop();
    const items = [f.a, f.b].map(handle => ({
      kind: "file", getAsFile: () => null, getAsFileSystemHandle: async () => handle
    }));
    await assert.rejects(drop({ preventDefault() {}, dataTransfer: { types: ["Files"], items } }), /oneFolder/);
    assert.equal(f.commits, 0);
  } finally {
    delete globalThis.document;
  }
});

test("close menu uses the clicked tab, including boundaries and stale references", () => {
  const tabs = ["a", "b", "c", "d"];
  assert.deepEqual(tabsToClose(tabs, "closeCurrent", "b"), ["b"]);
  assert.deepEqual(tabsToClose(tabs, "closeOthers", "b"), ["a", "c", "d"]);
  assert.deepEqual(tabsToClose(tabs, "closeLeft", "b"), ["a"]);
  assert.deepEqual(tabsToClose(tabs, "closeRight", "b"), ["c", "d"]);
  assert.deepEqual(tabsToClose(tabs, "closeLeft", "a"), []);
  assert.deepEqual(tabsToClose(tabs, "closeRight", "d"), []);
  assert.deepEqual(tabsToClose(tabs, "closeOthers", "missing"), []);
  assert.deepEqual(tabsToClose(tabs, "closeAll"), tabs);
});

test("closing others leaves the reference unsaved and workspace unchanged", async () => {
  const f = fixture();
  await f.workspace.adoptDirectory(f.a);
  const a = tab("a"), b = tab("b"), c = tab("c", "A", false);
  f.documents.push(a, b, c);
  f.choice = "cancel";
  assert.equal(await f.workspace.closeTabs("closeOthers", b), false);
  assert.deepEqual(f.documents, [a, b, c]);
  assert.deepEqual(f.prompts, [[a]]);
  f.choice = "discardClose";
  assert.ok(await f.workspace.closeTabs("closeOthers", b));
  assert.deepEqual(f.documents, [b]);
  assert.equal(b.original, "original");
  assert.equal(f.workspace.root, f.a);
  assert.equal(f.commits, 1);
  assert.equal(f.saves.length, 0);
});

test("save failure keeps all tabs, retry saves only remaining edits", async () => {
  const f = fixture();
  const a = tab("a"), b = tab("b");
  f.documents.push(a, b);
  f.choice = "saveAll";
  f.failSave = b;
  assert.equal(await f.workspace.closeTabs("closeAll"), false);
  assert.deepEqual(f.documents, [a, b]);
  f.failSave = null;
  assert.ok(await f.workspace.closeTabs("closeAll"));
  assert.deepEqual(f.saves, [a, b, b]);
  assert.deepEqual(f.prompts, [[a, b], [b]]);
  assert.equal(f.documents.length, 0);
});

test("do not close newly edited documents or prompt for clean files", async () => {
  const f = fixture();
  const a = tab("a"), b = tab("b", "A", false);
  f.documents.push(a, b);
  f.choice = "discardClose";
  f.onPrompt = () => { b.state.doc = "new"; };
  assert.equal(await f.workspace.closeTabs("closeAll"), false);
  assert.deepEqual(f.documents, [a, b]);
  b.state.doc = b.original;
  assert.ok(await f.workspace.closeTabs("closeRight", a));
  assert.deepEqual(f.documents, [a]);
  assert.equal(f.prompts.length, 1);
});
