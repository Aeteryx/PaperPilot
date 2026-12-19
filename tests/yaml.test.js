import assert from "node:assert/strict";
import test from "node:test";
import { formatCode } from "../src/editor/format-code.js";
import { fileType, previewType } from "../src/editor/languages.js";
import { parseYaml } from "../src/editor/yaml.js";

test("YAML supports both file extensions and structure preview", () => {
  assert.equal(fileType("settings.YML"), "yaml");
  assert.equal(previewType("settings.yaml"), "yaml");
});

test("YAML detects syntax, duplicate keys and unresolved aliases", () => {
  assert.throws(() => parseYaml("key: ["), /line 1/);
  assert.throws(() => parseYaml("key: 1\nkey: 2"), { code: "DUPLICATE_KEY" });
  assert.throws(() => parseYaml("base: &base 1\n---\nvalue: *base"), /3:8 · Undefined YAML alias/);
  assert.doesNotThrow(() => parseYaml("loop: &loop [*loop]"));
});

test("YAML formatting preserves comments, anchors, block scalars and documents", async () => {
  const source = [
    "# keep comment",
    "base: &base",
    "    feature: true",
    "alias: *base",
    "literal: |-",
    "  first",
    "  second",
    "folded: >-",
    "  a wrapped",
    "  sentence",
    "---",
    "flag: false"
  ].join("\n");
  const result = await formatCode(source, "yaml");
  assert.match(result, /# keep comment/);
  assert.match(result, /^ {2}feature: true$/m);
  assert.match(result, /&base/);
  assert.match(result, /\*base/);
  const documents = parseYaml(result);
  assert.equal(documents.length, 2);
  assert.equal(documents[0].get("literal"), "first\nsecond");
  assert.equal(documents[0].get("folded"), "a wrapped sentence");
  assert.equal(documents[1].get("flag"), false);
});
