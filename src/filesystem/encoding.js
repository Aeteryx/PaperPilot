import { readText, writeText } from "./codecs.js";

export const groups = {
  Unicode: ["utf-8", "utf-16le", "utf-16be"],
  chinese: ["gbk", "gb18030", "big5"],
  japanese: ["shift_jis", "euc-jp"],
  korean: ["euc-kr"],
  european: ["windows-1252", "windows-1251", "windows-1250", "iso-8859-1"]
};
const legacy = Object.values(groups).slice(1).flat();
const names = [...groups.Unicode, ...legacy];
const signatures = { "utf-8": [239, 187, 191], "utf-16le": [255, 254], "utf-16be": [254, 255] };
export const label = name => ({ shift_jis: "Shift_JIS", big5: "Big5" })[name] ??
  name.toUpperCase().replace("WINDOWS", "Windows");
export const formatLabel = ({ encoding, bom }) => label(encoding) +
  (signatures[encoding] ? (bom.length ? " BOM" : " No BOM") : "");
export const fileEncodings = names.flatMap(encoding =>
  (signatures[encoding] ? [[], signatures[encoding]] : [[]]).map(bom => ({ encoding, bom })));

function signature(bytes) {
  return groups.Unicode.find(name => signatures[name].every((b, i) => bytes[i] === b));
}

// A zero byte can occur far beyond the first block of CJK text. Count
// ASCII code units across the entire file, preserving byte alignment.
function utf16Hint(bytes) {
  if (bytes.length < 2 || bytes.length % 2) return;
  const first = bytes.indexOf(0);
  if (first >= 0) {
    const counts = [0, 0];
    for (let i = first; i < bytes.length; i++) {
      if (bytes[i] !== 0) continue;
      const other = bytes[i ^ 1];
      if (!other) return; // Both byte orders contain a NUL code point.
      if ((other >= 32 && other <= 126) || other === 9 || other === 10 || other === 13) counts[i % 2]++;
    }
    if (counts[1] > 2 * counts[0]) return "utf-16le";
    if (counts[0] > 2 * counts[1]) return "utf-16be";
    return;
  }

  // Without zero bytes the same bytes may be ordinary UTF-8 or legacy
  // text. Only suggest a strong match, and require a preview confirmation.
  if (bytes.length < 4) return;
  const sample = bytes.subarray(0, 4096);
  const scores = ["utf-16le", "utf-16be"].map(name => {
    try {
      const text = readText(sample, name);
      const common = text.match(/[中文简体繁體汉漢字测试測試文件编码編碼你好世界日本語資料東京保存]/gu)?.length ?? 0;
      const cyrillic = text.match(/[А-Яа-яЁё]/gu)?.length ?? 0;
      return Math.max(common, cyrillic >= 3 ? cyrillic : 0);
    } catch { return 0; }
  });
  if (Math.max(...scores) < Math.max(2, sample.length / 4) || scores[0] === scores[1]) return;
  return scores[0] > scores[1] ? "utf-16le" : "utf-16be";
}

// A valid legacy decoding is not proof of the author's intent. Rank only a
// bounded sample, then validate the entire file and flag guesses for review.
function candidates(bytes) {
  if (bytes.includes(0)) return [];
  const sample = bytes.subarray(0, 4096);
  const ranked = [];
  for (const name of legacy) {
    for (let trim = 0; trim <= (bytes.length > sample.length ? 3 : 0); trim++) {
      try {
        const text = readText(sample.subarray(0, sample.length - trim), name);
        let score = 0;
        for (const c of text) {
          if (/[\x80-\x9f\ue000-\uf8ff]/u.test(c)) score -= 10;
          else if (/[中文简体繁體汉漢字测试測試文件编码編碼你好世界日本語資料東京保存]/u.test(c)) score += 6;
          else if (/[ぁ-ヿ가-힣]/u.test(c)) score += 3;
          else if (/\p{Script=Han}/u.test(c)) score += 1;
          else if (/[а-яё]/iu.test(c)) score += 0.6;
          else if (c > "\x7f") score += 0.1;
        }
        ranked.push({ name, score });
        break;
      } catch { /* Allow a partial sequence at the sample boundary. */ }
    }
  }
  return ranked.sort((a, b) => b.score - a.score).map(item => item.name);
}

export function decode(bytes, requested) {
  const marked = signature(bytes);
  if (requested !== undefined && !names.includes(requested)) throw new Error("unsupportedEncoding");
  if (marked && requested && requested !== marked) throw new Error("invalidEncoding");
  const bom = marked ? signatures[marked] : [];
  let encoding = requested ?? marked ?? "utf-8";
  let value, guessed = false;
  if (!marked && !requested) {
    const hint = utf16Hint(bytes);
    if (hint) {
      try {
        const format = decode(bytes, hint);
        format.guessed = true;
        if (!bytes.includes(0)) format.ambiguous = true;
        return format;
      } catch (error) {
        if (error.message !== "invalidEncoding") throw error;
      }
    }
  }
  try {
    if (encoding === "utf-8" && bytes.includes(0)) throw new Error("unsupportedEncoding");
    value = readText(bytes.subarray(bom.length), encoding);
    if (value.includes("\0")) throw new Error("unsupportedEncoding");
  } catch (cause) {
    if (marked || requested) throw new Error("invalidEncoding", { cause });
    guessed = true;
    value = undefined;
    for (const name of candidates(bytes)) {
      try {
        const result = readText(bytes, name);
        if (result.includes("\0")) continue;
        encoding = name;
        value = result;
        break;
      } catch { /* Try the next strict decoder. */ }
    }
    if (value === undefined) throw new Error("unsupportedEncoding", { cause });
  }
  const endings = value.match(/\r\n|\r|\n/g) ?? [];
  return { encoding, bom: [...bom], guessed, endings, eol: endings[0] ?? "\n", text: value.replace(/\r\n|\r/g, "\n") };
}

// Preview only a short prefix. Trim a split multibyte character at the
// boundary. Confirmation always runs a second, strict, full-file decode.
export function encodingPreview(bytes, encoding) {
  const sample = bytes.subarray(0, 1024);
  for (let trim = 0; trim <= (sample.length < bytes.length ? 3 : 0); trim++) {
    try {
      return decode(sample.subarray(0, sample.length - trim), encoding).text;
    } catch (error) {
      if (error.message !== "invalidEncoding") throw error;
    }
  }
}

export async function decodeForOpen(bytes, requested, choose) {
  let suggested, failed = false;
  try {
    const format = decode(bytes, requested);
    if (!format.ambiguous) return format;
    suggested = format.encoding;
  } catch (error) {
    // A malformed file with a BOM must not be reinterpreted by dropping
    // its signature or substituting invalid characters.
    if (signature(bytes) || !["unsupportedEncoding", "invalidEncoding"].includes(error.message)) throw error;
    suggested = requested ?? "utf-16le";
    failed = true;
  }
  for (;;) {
    const encoding = await choose(suggested, failed, name => encodingPreview(bytes, name));
    if (!encoding) return;
    try {
      return decode(bytes, encoding);
    } catch (error) {
      if (error.message !== "invalidEncoding") throw error;
      suggested = encoding;
      failed = true;
    }
  }
}

export const maxFileBytes = 50 * 1024 ** 2;

export function encode(text, { encoding, bom = [], eol = "\n", endings = [] }) {
  if (!names.includes(encoding)) throw new Error("unsupportedEncoding");
  if (bom.length && (signatures[encoding]?.length !== bom.length ||
      !signatures[encoding].every((byte, i) => bom[i] === byte))) throw new Error("invalidEncoding");
  let n = 0;
  const value = text.replace(/\n/g, () => endings[n++] ?? eol);
  function fail(index, char) {
    const lines = value.slice(0, index).split(/\r\n|\r|\n/);
    const code = "U+" + char.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
    const error = new Error("invalidEncoding: " + label(encoding) + " " + code);
    error.character = { char, code, encoding: label(encoding), line: lines.length, col: [...lines.at(-1)].length + 1 };
    throw error;
  }
  const invalid = value.search(/[\0\ud800-\udfff]/u);
  if (invalid >= 0) fail(invalid, value[invalid]);
  const minimum = value.length * (encoding.startsWith("utf-16") ? 2 : 1);
  if (minimum + bom.length > maxFileBytes) throw new Error("saveTooLarge");
  const body = writeText(value, encoding, fail);
  if (body.length + bom.length > maxFileBytes) throw new Error("saveTooLarge");
  const bytes = new Uint8Array(bom.length + body.length);
  bytes.set(bom);
  bytes.set(body, bom.length);
  // Validate the exact disk representation, including literal signatures
  // and adjacent CR/LF that could otherwise collapse into one newline.
  if ((!bom.length && signature(bytes)) || readText(body, encoding) !== value || value.replace(/\r\n|\r/g, "\n") !== text) throw new Error("invalidEncoding");
  return bytes;
}
