import test from "node:test";
import assert from "node:assert/strict";
import { decode, encode } from "../src/filesystem/encoding.js";

const cases = [
  ["utf-8", [], "中文・日本語"],
  ["utf-8", [0xef, 0xbb, 0xbf], "日本語"],
  ["shift_jis", [], "日本語"]
];

for (const [encoding, bom, text] of cases) {
  test(`${encoding} ${bom.length ? "BOM" : "no BOM"} round trip`, () => {
    const bytes = encode(text + "\nLine\nEnd", { encoding, bom, eol: "\r\n", endings: ["\r\n", "\n"] });
    const format = decode(bytes);
    assert.equal(format.encoding, encoding);
    assert.equal(format.text, text + "\nLine\nEnd");
    assert.deepEqual(format.bom, bom);
    assert.deepEqual(format.endings, ["\r\n", "\n"]);
    assert.deepEqual(encode(format.text, format), bytes);
  });
}

test("unrepresentable Shift_JIS characters reject the save", () => {
  assert.throws(() => encode("𠮷", { encoding: "shift_jis", bom: [], eol: "\n" }), /Shift_JIS/);
});


test("reject unsupported UTF-16 instead of interpreting it as Shift_JIS", () => {
  for (const bytes of [[0xff, 0xfe, 0x41, 0], [0xfe, 0xff, 0, 0x41]]) {
    assert.throws(() => decode(Uint8Array.from(bytes)), /unsupportedEncoding/);
  }
  assert.throws(() => encode("test", { encoding: "utf-16le", bom: [], eol: "\n" }), /unsupportedEncoding/);
});

test("reject invalid Unicode instead of letting UTF-8 replace it with U+FFFD", () => {
  assert.throws(() => encode("\ud800", { encoding: "utf-8", bom: [], eol: "\n" }), /invalidEncoding/);
});

test("preserve a literal U+FEFF immediately after the UTF-8 signature", () => {
  const text = "\uFEFF日本";
  const bytes = encode(text, { encoding: "utf-8", bom: [0xef, 0xbb, 0xbf], eol: "\n" });
  assert.equal(decode(bytes).text, text);
  assert.throws(() => encode(text, { encoding: "utf-8", bom: [], eol: "\n" }), /invalidEncoding/);
});

test("Shift_JIS encodes known bytes and does not accept a BOM", () => {
  const format = { encoding: "shift_jis", bom: [], eol: "\r\n" };
  assert.deepEqual([...encode("日本\nABC", format)], [0x93, 0xfa, 0x96, 0x7b, 13, 10, 65, 66, 67]);
  assert.throws(() => encode("日本", { ...format, bom: [0xef, 0xbb, 0xbf] }), /invalidEncoding/);
});
