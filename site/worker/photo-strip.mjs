// Removes metadata (EXIF, GPS, camera, XMP, IPTC, comments, text chunks) from JPEG, PNG and WebP files
// WITHOUT re-encoding: the compressed picture data are copied byte for byte (WS-PH-4). Pure functions, no I/O.

export class PhotoError extends Error { constructor(m) { super(m); this.name = "PhotoError"; } }
const fail = msg => { throw new PhotoError(msg); };
const u8 = b => (b instanceof Uint8Array ? b : new Uint8Array(b));
const ascii = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n));

// The file type decided from the bytes, never from the name: "jpeg", "png", "webp" or null.
export function sniff(input) {
  const b = u8(input);
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 8 && b[0] === 0x89 && ascii(b, 1, 3) === "PNG" && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "png";
  if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "webp";
  return null;
}

// Reads the orientation (1 to 8) from a TIFF block as found inside EXIF; 1 when absent or unreadable.
export function exifOrientation(tiff) {
  try {
    const b = u8(tiff);
    const le = ascii(b, 0, 2) === "II";
    if (!le && ascii(b, 0, 2) !== "MM") return 1;
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const u16 = at => dv.getUint16(at, le), u32 = at => dv.getUint32(at, le);
    if (u16(2) !== 42) return 1;
    const ifd = u32(4), count = u16(ifd);
    for (let i = 0; i < count; i++) {
      const e = ifd + 2 + i * 12;
      if (u16(e) === 0x0112 && u16(e + 2) === 3) { const v = u16(e + 8); return v >= 1 && v <= 8 ? v : 1; }
    }
  } catch { /* unreadable: treat as upright */ }
  return 1;
}

// A minimal TIFF block holding only the orientation tag (nothing else survives from the original EXIF).
const orientationTiff = o => Uint8Array.from([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0, 0, 0]);

const concat = parts => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

// ---------- JPEG ----------
// Segments that stay: JFIF (APP0), the color profile (APP2 ICC_PROFILE) and Adobe's color flag (APP14), which decoders need.
// Everything else application-specific or textual goes: EXIF/XMP (APP1), Photoshop/IPTC (APP13), multi-picture (APP2 MPF), comments.
function keepJpegSegment(marker, b, at, len) {
  if (marker === 0xe0) return ascii(b, at + 4, 5) === "JFIF\0";
  if (marker === 0xe2) return ascii(b, at + 4, 12) === "ICC_PROFILE\0";
  if (marker === 0xee) return ascii(b, at + 4, 5) === "Adobe";
  return !(marker >= 0xe1 && marker <= 0xef) && marker !== 0xfe;
}

export function stripJpeg(input) {
  const b = u8(input);
  if (sniff(b) !== "jpeg") fail("That file is not a JPEG.");
  const out = [b.subarray(0, 2)];
  let orientation = 1, at = 2, afterJfif = 1, ended = false;
  while (at < b.length) {
    if (b[at] !== 0xff) fail("The JPEG is damaged.");
    while (b[at] === 0xff && at < b.length) at++;            // fill bytes
    const marker = b[at]; const start = at - 1; at++;
    if (marker === 0xd9) { out.push(b.subarray(start, at)); ended = true; break; }   // EOI: anything after it is dropped
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { out.push(b.subarray(start, at)); continue; }
    if (at + 2 > b.length) fail("The JPEG is damaged.");
    const len = (b[at] << 8) | b[at + 1];
    if (len < 2 || at + len > b.length) fail("The JPEG is damaged.");
    const segEnd = at + len;
    if (marker === 0xe1 && ascii(b, at + 2, 6) === "Exif\0\0") orientation = Math.max(orientation === 1 ? exifOrientation(b.subarray(at + 8, segEnd)) : orientation, 1);
    if (keepJpegSegment(marker, b, at - 2, len)) {
      out.push(b.subarray(start, segEnd));
      if (marker === 0xe0 && out.length === 2) afterJfif = 2;
    }
    at = segEnd;
    if (marker === 0xda) {                                   // scan data: copy until the next real marker
      const from = at;
      while (at < b.length) {
        if (b[at] === 0xff && b[at + 1] !== 0x00 && !(b[at + 1] >= 0xd0 && b[at + 1] <= 0xd7) && b[at + 1] !== 0xff) break;
        at++;
      }
      out.push(b.subarray(from, at));
    }
  }
  if (!ended) fail("The JPEG is damaged.");
  if (orientation !== 1) {
    const tiff = orientationTiff(orientation), len = 2 + 6 + tiff.length;
    out.splice(afterJfif, 0, concat([Uint8Array.from([0xff, 0xe1, len >> 8, len & 255]), new TextEncoder().encode("Exif\0\0"), tiff]));
  }
  return { bytes: concat(out), type: "image/jpeg", ext: "jpg", orientation };
}

// ---------- PNG ----------
// Whitelist of chunks that describe the picture itself; text, EXIF, time stamps and unknown chunks are dropped.
const PNG_KEEP = new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "sBIT", "bKGD", "hIST", "pHYs", "sPLT", "cICP", "mDCV", "cLLI", "acTL", "fcTL", "fdAT"]);

export function stripPng(input) {
  const b = u8(input);
  if (sniff(b) !== "png") fail("That file is not a PNG.");
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out = [b.subarray(0, 8)];
  let at = 8, first = true, ended = false;
  while (at + 12 <= b.length) {
    const len = dv.getUint32(at), type = ascii(b, at + 4, 4), end = at + 12 + len;
    if (end > b.length) fail("The PNG is damaged.");
    if (first && type !== "IHDR") fail("The PNG is damaged.");
    first = false;
    if (PNG_KEEP.has(type)) out.push(b.subarray(at, end));
    at = end;
    if (type === "IEND") { ended = true; break; }             // anything after IEND is dropped
  }
  if (!ended) fail("The PNG is damaged.");
  return { bytes: concat(out), type: "image/png", ext: "png", orientation: 1 };
}

// ---------- WebP ----------
export function stripWebp(input) {
  const b = u8(input);
  if (sniff(b) !== "webp") fail("That file is not a WebP.");
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const riffEnd = Math.min(8 + dv.getUint32(4, true), b.length);
  const chunks = []; let orientation = 1, at = 12, extended = false;
  while (at + 8 <= riffEnd) {
    const type = ascii(b, at, 4), len = dv.getUint32(at + 4, true), end = at + 8 + len + (len & 1);
    if (at + 8 + len > riffEnd) fail("The WebP is damaged.");
    if (type === "EXIF") { let t = b.subarray(at + 8, at + 8 + len); if (ascii(t, 0, 6) === "Exif\0\0") t = t.subarray(6); orientation = exifOrientation(t); }
    else if (type !== "XMP ") chunks.push({ type, data: b.subarray(at + 8, at + 8 + len) });
    if (type === "VP8X") extended = true;
    at = end;
  }
  if (!chunks.some(c => ["VP8 ", "VP8L", "ANMF"].includes(c.type))) fail("The WebP is damaged.");
  if (orientation !== 1 && !extended) fail("This WebP carries a rotation flag but has no extended header. Please export it again, or upload the JPEG.");
  const parts = [];
  for (const c of chunks.filter(c => c.type !== "EXIF")) {
    let data = c.data;
    if (c.type === "VP8X") { data = Uint8Array.from(data); data[0] = (data[0] & ~0x0c) | (orientation !== 1 ? 0x08 : 0); }   // clear the XMP flag; keep EXIF only for rotation
    const head = new Uint8Array(8); head.set(new TextEncoder().encode(c.type));
    new DataView(head.buffer).setUint32(4, data.length, true);
    parts.push(head, data); if (data.length & 1) parts.push(Uint8Array.of(0));
    if (c.type === "VP8X" && orientation !== 1) { /* the EXIF chunk goes after the other chunks, below */ }
  }
  if (orientation !== 1) {
    const t = orientationTiff(orientation), head = new Uint8Array(8);
    head.set(new TextEncoder().encode("EXIF")); new DataView(head.buffer).setUint32(4, t.length, true);
    parts.push(head, t);
  }
  const body = concat(parts), riff = new Uint8Array(12);
  riff.set(new TextEncoder().encode("RIFF")); new DataView(riff.buffer).setUint32(4, 4 + body.length, true); riff.set(new TextEncoder().encode("WEBP"), 8);
  return { bytes: concat([riff, body]), type: "image/webp", ext: "webp", orientation };
}

// Strips whatever the file is. Throws PhotoError (with a plain message) for anything else or a damaged file.
export function stripPhoto(input) {
  const kind = sniff(input);
  if (kind === "jpeg") return stripJpeg(input);
  if (kind === "png") return stripPng(input);
  if (kind === "webp") return stripWebp(input);
  fail("Only JPEG, PNG and WebP photos can be uploaded.");
}

// Pixel size read from the (already stripped) file: { width, height } or nulls when the file does not say.
export function dimensions(input) {
  const b = u8(input), none = { width: null, height: null };
  try {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const kind = sniff(b);
    if (kind === "png") return { width: dv.getUint32(16), height: dv.getUint32(20) };
    if (kind === "jpeg") {
      let at = 2;
      while (at + 4 < b.length) {
        if (b[at] !== 0xff) return none;
        const m = b[at + 1], len = dv.getUint16(at + 2);
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { height: dv.getUint16(at + 5), width: dv.getUint16(at + 7) };
        at += 2 + len;
      }
    }
    if (kind === "webp") {
      const t = ascii(b, 12, 4);
      if (t === "VP8X") return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
      if (t === "VP8L") { const v = dv.getUint32(21, true); return { width: 1 + (v & 0x3fff), height: 1 + ((v >> 14) & 0x3fff) }; }
      if (t === "VP8 ") return { width: dv.getUint16(26, true) & 0x3fff, height: dv.getUint16(28, true) & 0x3fff };
    }
  } catch { /* fall through */ }
  return none;
}
