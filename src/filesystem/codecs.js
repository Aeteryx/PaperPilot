// Derive the encoder from the offline browser decoder. Only reversible
// sequences are eligible. Build a table once, on the first write per codec.
const tables = new Map();
const strict = name => new TextDecoder(name, { fatal: true, ignoreBOM: true });

function fourBytes(n) {
  return [0x81 + Math.floor(n / 12600), 48 + Math.floor(n / 1260) % 10,
    0x81 + Math.floor(n / 10) % 126, 48 + n % 10];
}

export function readText(bytes, name) {
  // WHATWG aliases ISO-8859-1 to Windows-1252, including the C1 range.
  if (name === "iso-8859-1") {
    const chunks = [];
    for (let i = 0; i < bytes.length; i += 8192) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
    return chunks.join("");
  }
  if (name === "gbk") {
    // Some native GBK decoders also accept GB18030 four-byte sequences.
    for (let i = 0; i < bytes.length; i++) {
      if (bytes[i] <= 0x80) continue;
      const trail = bytes[++i];
      if (!(trail >= 0x40 && trail <= 0xfe && trail !== 0x7f)) throw new Error("invalidEncoding");
    }
  }
  return strict(name).decode(bytes);
}

function reverse(name) {
  if (tables.has(name)) return tables.get(name);
  const map = new Map();
  const decoder = strict(name);
  function add(...seq) {
    const bytes = Uint8Array.from(seq);
    try {
      const char = decoder.decode(bytes);
      // The fatal decoder rejects malformed input. GB18030 also has a
      // legitimate mapping for the literal character U+FFFD (84 31 A4 37).
      if (char && char.length === (char.codePointAt(0) > 65535 ? 2 : 1) && !map.has(char)) {
        map.set(char, bytes);
      }
    } catch { /* Unassigned sequence */ }
  }
  for (let i = 0; i < 256; i++) add(i);
  if (!name.startsWith("windows-")) {
    for (let i = 129; i <= 254; i++) {
      if (name === "shift_jis" && i >= 160 && i < 224) continue;
      for (let j = 64; j <= 254; j++) {
        add(i, j);
        if (name === "euc-jp" && i >= 161 && j >= 161) add(143, i, j);
      }
    }
  }
  if (name === "gb18030") {
    // GB18030 BMP range pointers. Supplementary planes are contiguous.
    for (let i = 0; i <= 39419; i++) add(...fourBytes(i));
  }
  tables.set(name, map);
  return map;
}

export function writeText(value, name, fail) {
  if (name === "utf-8") return new TextEncoder().encode(value);
  if (name.startsWith("utf-16")) {
    const data = new DataView(new ArrayBuffer(value.length * 2));
    for (let i = 0; i < value.length; i++) data.setUint16(i * 2, value.charCodeAt(i), name === "utf-16le");
    return new Uint8Array(data.buffer);
  }
  const latin = name === "iso-8859-1";
  const table = latin ? null : reverse(name);
  const bytes = new Uint8Array(value.length * (latin || name.startsWith("windows-") ? 1 :
    name === "gb18030" ? 4 : name === "euc-jp" ? 3 : 2));
  let offset = 0, index = 0;
  for (const char of value) {
    const cp = char.codePointAt(0);
    if (cp < 128 || (latin && cp < 256)) bytes[offset++] = cp;
    else {
      const seq = name === "gb18030" && cp >= 65536 ? fourBytes(189000 + cp - 65536) : table?.get(char);
      if (!seq) fail(index, char);
      bytes.set(seq, offset);
      offset += seq.length;
    }
    index += char.length;
  }
  return bytes.subarray(0, offset);
}
