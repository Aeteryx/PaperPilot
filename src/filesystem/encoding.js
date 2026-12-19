const utf8 = new TextEncoder();
const strict = encoding => new TextDecoder(encoding, { fatal: true, ignoreBOM: true });
const utf8Bom = [0xef, 0xbb, 0xbf];
let shiftJis;

function sjisMap() {
  if (shiftJis) return shiftJis;
  const decoder = strict("shift_jis");
  const map = new Map();
  function add(bytes) {
    try {
      const value = decoder.decode(Uint8Array.from(bytes));
      if ([...value].length === 1 && !map.has(value)) map.set(value, bytes);
    } catch {
      // Undefined byte sequences have no encoding.
    }
  }
  for (let byte = 0; byte < 256; byte++) add([byte]);
  for (let lead = 0x81; lead <= 0xfc; lead++) {
    for (let trail = 0x40; trail <= 0xfc; trail++) add([lead, trail]);
  }
  shiftJis = map;
  return map;
}

export function decode(bytes, requested) {
  let encoding = requested ?? "utf-8";
  let bom = 0;
  if (utf8Bom.every((byte, index) => bytes[index] === byte)) bom = utf8Bom.length;
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) {
    throw new Error("unsupportedEncoding");
  }
  if (requested !== undefined && requested !== "utf-8" && requested !== "shift_jis") throw new Error("unsupportedEncoding");
  if (bom && encoding !== "utf-8") throw new Error("invalidEncoding");
  let value;
  try {
    value = strict(encoding).decode(bytes.subarray(bom));
  } catch (error) {
    if (bom || requested) throw new Error("invalidEncoding", { cause: error });
    encoding = "shift_jis";
    value = strict(encoding).decode(bytes);
  }
  if (value.includes("\0")) throw new Error("unsupportedEncoding");
  const endings = value.match(/\r\n|\r|\n/g) ?? [];
  return { encoding, bom: [...bytes.subarray(0, bom)], endings, eol: endings[0] ?? "\n", text: value.replace(/\r\n|\r/g, "\n") };
}

export function encode(text, { encoding, bom, eol, endings = [] }) {
  if (encoding !== "utf-8" && encoding !== "shift_jis") throw new Error("unsupportedEncoding");
  if (bom.length && (encoding !== "utf-8" || bom.length !== utf8Bom.length ||
      !utf8Bom.every((byte, index) => bom[index] === byte))) {
    throw new Error("invalidEncoding");
  }
  let line = 0;
  const value = text.replace(/\n/g, () => endings[line++] ?? eol);
  if (value.includes("\0") || (encoding === "utf-8" && !bom.length && value.startsWith("\uFEFF"))) {
    throw new Error("invalidEncoding");
  }
  let body;
  if (encoding === "utf-8") {
    body = utf8.encode(value);
  } else {
    const map = sjisMap();
    body = new Uint8Array(value.length * 2);
    let offset = 0;
    for (const character of value) {
      const bytes = map.get(character);
      if (!bytes) throw new Error(`Shift_JIS: ${character} (U+${character.codePointAt(0).toString(16).toUpperCase()})`);
      body.set(bytes, offset);
      offset += bytes.length;
    }
    body = body.subarray(0, offset);
  }
  // Check with the chosen codec, since ASCII bytes are valid in both encodings.
  if (strict(encoding).decode(body) !== value) throw new Error("invalidEncoding");
  const bytes = new Uint8Array(bom.length + body.length);
  bytes.set(bom);
  bytes.set(body, bom.length);
  return bytes;
}

