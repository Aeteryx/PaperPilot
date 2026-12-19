import assert from "node:assert/strict";
import test from "node:test";
import { legalComments, verifyPackage } from "../scripts/third-party.mjs";

const pkg = { name: "sample", version: "1.0.0", license: "MIT" };
const app = { dependencies: { sample: "^1" }, devDependencies: {} };
const lock = {
  packages: { "sample@1.0.0": {} },
  importers: { ".": { dependencies: { sample: { specifier: "^1", version: "1.0.0" } } } }
};

test("preserve inline and multiline vendor attribution without unrelated comments", () => {
  const notices = ["/*! @license Example */", "/**\n * Copyright 2025 Authors\n */", "// @preserve notice"];
  const source = ["// ordinary comment", ...notices, "/* ordinary block */"].join("\n");
  assert.deepEqual(legalComments(source), notices);
});

test("reject missing or unreviewed upstream license types", () => {
  assert.doesNotThrow(() => verifyPackage(pkg, lock, app));
  for (const license of [undefined, "UNKNOWN", "(MPL-2.0 OR Apache-2.0)"]) {
    assert.throws(() => verifyPackage({ ...pkg, license }, lock, app), /Review license/);
  }
});

test("reject installed versions or dependency ranges inconsistent with the lockfile", () => {
  assert.throws(() => verifyPackage({ ...pkg, version: "1.0.1" }, lock, app), /Lockfile mismatch/);
  assert.throws(() => verifyPackage(pkg, lock, { ...app, dependencies: { sample: "^2" } }), /Direct dependency mismatch/);
});
