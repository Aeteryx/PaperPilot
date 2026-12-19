import test from "node:test";
import assert from "node:assert/strict";
import { decode, encode, decodeForOpen, encodingPreview } from "../src/filesystem/encoding.js";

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


test("detect UTF-16 signatures and reject malformed inputs", () => {
  for (const bytes of [[0xff, 0xfe, 0x41, 0], [0xfe, 0xff, 0, 0x41]]) {
    assert.equal(decode(Uint8Array.from(bytes)).text, "A");
    assert.throws(() => decode(Uint8Array.from(bytes.slice(0, 3))), /invalidEncoding/);
  }
  assert.throws(() => encode("test", { encoding: "utf-32le" }), /unsupportedEncoding/);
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

test("gbk known bytes", () => {
  const bytes = Uint8Array.from([214, 208, 206, 196]);
  const text = "中文";
  assert.equal(decode(bytes, "gbk").text, text);
  assert.deepEqual(encode(text, { encoding: "gbk" }), bytes);
});

test("gb18030 known bytes", () => {
  const bytes = Uint8Array.from([186, 186, 149, 52, 178, 53, 149, 48, 207, 53, 129, 57, 238, 57]);
  const text = "汉𠮷🤩㐀";
  assert.equal(decode(bytes, "gb18030").text, text);
  assert.deepEqual(encode(text, { encoding: "gb18030" }), bytes);
});

test("big5 known bytes", () => {
  const bytes = Uint8Array.from([193, 99, 197, 233]);
  const text = "繁體";
  assert.equal(decode(bytes, "big5").text, text);
  assert.deepEqual(encode(text, { encoding: "big5" }), bytes);
});

test("euc-jp known bytes", () => {
  const bytes = Uint8Array.from([198, 252, 203, 220]);
  const text = "日本";
  assert.equal(decode(bytes, "euc-jp").text, text);
  assert.deepEqual(encode(text, { encoding: "euc-jp" }), bytes);
});

test("euc-kr known bytes", () => {
  const bytes = Uint8Array.from([199, 209, 177, 219]);
  const text = "한글";
  assert.equal(decode(bytes, "euc-kr").text, text);
  assert.deepEqual(encode(text, { encoding: "euc-kr" }), bytes);
});

test("windows-1250 known bytes", () => {
  const bytes = Uint8Array.from([163, 243, 100, 159]);
  const text = "Łódź";
  assert.equal(decode(bytes, "windows-1250").text, text);
  assert.deepEqual(encode(text, { encoding: "windows-1250" }), bytes);
});

test("windows-1251 known bytes", () => {
  const bytes = Uint8Array.from([207, 240, 232, 226, 229, 242]);
  const text = "Привет";
  assert.equal(decode(bytes, "windows-1251").text, text);
  assert.deepEqual(encode(text, { encoding: "windows-1251" }), bytes);
});

test("windows-1252 known bytes", () => {
  const bytes = Uint8Array.from([128, 100, 233, 106, 224]);
  const text = "€déjà";
  assert.equal(decode(bytes, "windows-1252").text, text);
  assert.deepEqual(encode(text, { encoding: "windows-1252" }), bytes);
});

test("iso-8859-1 known bytes", () => {
  const bytes = Uint8Array.from([128, 233]);
  const text = "\x80é";
  assert.equal(decode(bytes, "iso-8859-1").text, text);
  assert.deepEqual(encode(text, { encoding: "iso-8859-1" }), bytes);
});

test("utf-16le known bytes", () => {
  const bytes = Uint8Array.from([60, 216, 81, 223, 45, 78, 135, 101]);
  const text = "🍑中文";
  assert.equal(decode(bytes, "utf-16le").text, text);
  assert.deepEqual(encode(text, { encoding: "utf-16le" }), bytes);
});

test("utf-16be known bytes", () => {
  const bytes = Uint8Array.from([216, 60, 223, 81, 78, 45, 101, 135]);
  const text = "🍑中文";
  assert.equal(decode(bytes, "utf-16be").text, text);
  assert.deepEqual(encode(text, { encoding: "utf-16be" }), bytes);
});

for (const encoding of ["utf-16le", "utf-16be"]) {
  test(encoding + " detects ASCII code units after 4096 bytes and keeps mixed EOLs", () => {
    for (const suffix of ["A", "A\r\nB\nC\rD"]) {
      const original = "你".repeat(2048) + suffix;
      const bytes = Buffer.from(original, "utf16le");
      if (encoding === "utf-16be") bytes.swap16();
      const format = decode(bytes);
      assert.equal(format.encoding, encoding);
      assert.equal(format.guessed, true);
      assert.equal(format.text, original.replace(/\r\n?/g, "\n"));
      assert.deepEqual(encode(format.text, format), Uint8Array.from(bytes));
    }
  });

  test(encoding + " previews ambiguous text before accepting a user decision", async () => {
    const bytes = Buffer.from("你好", "utf16le");
    if (encoding === "utf-16be") bytes.swap16();
    let calls = 0;
    const result = await decodeForOpen(bytes, undefined, (hint, failed, preview) => {
      calls++;
      assert.equal(hint, encoding);
      assert.equal(failed, false);
      assert.equal(preview(hint), "你好");
      assert.equal(preview("utf-8"), bytes.toString("utf8"));
      return hint;
    });
    assert.equal(calls, 1);
    assert.equal(result.text, "你好");
    assert.equal(result.guessed, false);
    assert.equal(await decodeForOpen(bytes, undefined, () => undefined), undefined);
    const alternate = await decodeForOpen(bytes, undefined, () => "utf-8");
    assert.equal(alternate.text, bytes.toString("utf8"));
    assert.deepEqual(encode(alternate.text, alternate), Uint8Array.from(bytes));
  });
}

test("unresolved byte order offers manual decoding and leaves the source bytes intact", async () => {
  const bytes = Uint8Array.of(0, 78, 65, 0);
  const before = bytes.slice();
  assert.throws(() => decode(bytes), /unsupportedEncoding/);
  const result = await decodeForOpen(bytes, undefined, (suggested, failed, preview) => {
    assert.equal(failed, true);
    assert.equal(preview("utf-8"), undefined);
    assert.equal(preview("utf-16le"), "一A");
    return "utf-16le";
  });
  assert.equal(result.text, "一A");
  assert.deepEqual(bytes, before);
});

test("a valid prefix never permits a malformed suffix to be silently discarded", async () => {
  const bytes = Uint8Array.from([...new Uint8Array(1024).fill(65), 0xff]);
  let count = 0;
  const format = await decodeForOpen(bytes, "utf-8", (hint, failed, preview) => {
    assert.ok(failed);
    assert.equal(preview("utf-8"), "A".repeat(1024));
    return ++count === 1 ? "utf-8" : "iso-8859-1";
  });
  assert.equal(count, 2);
  assert.equal(format.text, "A".repeat(1024) + "ÿ");
  assert.deepEqual(encode(format.text, format), bytes);
});

test("preview boundary can split a character but malformed BOM files remain blocked", async () => {
  const text = "a".repeat(1023) + "🍑";
  const bytes = new TextEncoder().encode(text);
  assert.equal(encodingPreview(bytes, "utf-8"), "a".repeat(1023));
  assert.equal((await decodeForOpen(bytes, undefined, () => assert.fail())).text, text);
  await assert.rejects(decodeForOpen(Uint8Array.of(255, 254, 65), undefined, () => assert.fail()), /invalidEncoding/);
});

test("GB18030 preserves literal U+FFFD but rejects incomplete sequences", () => {
  const bytes = Uint8Array.of(0x84, 0x31, 0xa4, 0x37);
  const format = decode(bytes, "gb18030");
  assert.equal(format.text, "\ufffd");
  assert.deepEqual(encode(format.text + "!", format), Uint8Array.of(...bytes, 33));
  assert.throws(() => decode(bytes.slice(0, 3), "gb18030"), /invalidEncoding/);
  assert.throws(() => encode("\ufffd", { encoding: "gbk" }), /invalidEncoding/);
});
