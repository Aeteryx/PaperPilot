import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { languages, initialLocale } from "../src/ui/menus.js";

test("ten locales cover the same controls, search terms and placeholders", () => {
  const read = name => JSON.parse(readFileSync(new URL("../locales/" + name + ".json", import.meta.url)));
  const base = read("zh-CN");
  const fields = text => (text.match(/\{\w+\}/g) ?? []).sort();
  assert.equal(Object.keys(languages).length, 10);
  for (const key in languages) {
    const dict = read(key);
    for (const section of ["strings", "search"]) {
      assert.deepEqual(Object.keys(dict[section]).sort(), Object.keys(base[section]).sort(), key);
      for (const [id, text] of Object.entries(dict[section])) {
        assert.ok(text.trim(), key + id);
        assert.deepEqual(fields(text), fields(base[section][id]), key + id);
      }
    }
  }
});

test("language selection honors saved preferences and regional variants", () => {
  assert.equal(initialLocale("ja", ["de"]), "ja-JP");
  assert.equal(initialLocale("zh", ["ja"]), "zh-CN");
  assert.equal(initialLocale(null, ["zh-Hant-HK"]), "zh-TW");
  assert.equal(initialLocale(null, ["fr-CA"]), "fr-FR");
  assert.equal(initialLocale(null, ["xx"]), "en-US");
});

test("every interface language has the full community license", () => {
  for (const key of Object.keys(languages)) {
    const file = key === "en-US" ? "LICENSE" : "LICENSE." + key + ".txt";
    const text = readFileSync(new URL("../" + file, import.meta.url), "utf8");
    assert.ok(text.startsWith("PaperPilot Community License 1.0"), file);
    assert.ok(text.includes("Copyright © 2026 Aeteryx."), file);
    assert.deepEqual(text.match(/^\d+(?=\. )/gm), [..."123456789"], file);
    assert.equal(text.match(/^• /gm)?.length, 4, file);
    assert.ok(text.includes("THIRD_PARTY_NOTICES.md") && text.includes("licenses/"), file);
  }
});
