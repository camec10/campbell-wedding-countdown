// Made-up images with planted metadata, and an in-memory R2 look-alike, shared by the photo tests (no real photos, no real data).
export const enc = s => new TextEncoder().encode(s);
export const cat = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let a = 0; for (const x of p) { o.set(x, a); a += x.length; } return o; };
export const has = (bytes, text) => Buffer.from(bytes).includes(Buffer.from(text));
export const seg = (m, data) => cat(Uint8Array.of(0xff, m, (data.length + 2) >> 8, (data.length + 2) & 255), data);
// A made-up EXIF block with GPS-looking text, a camera name and an orientation tag.
export const exif = o => seg(0xe1, cat(enc("Exif\0\0"), Uint8Array.of(0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 2, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0x88, 0x25, 0, 2, 0, 0, 0, 12, 0, 0, 0, 26, 0, 0, 0, 0), enc("GPSLAT-12.34 CAMERAMAKE-ZED")));
export const SCAN = Uint8Array.of(0x12, 0x34, 0xff, 0x00, 0x56, 0xff, 0xd3, 0x78, 0x9a);   // includes a stuffed FF00 and a restart marker
// A made-up JPEG with metadata of every kind, a color profile and 4x2 pixels.
export function jpeg(o = 1) {
  return cat(Uint8Array.of(0xff, 0xd8), seg(0xe0, enc("JFIF\0\x01\x01\0\0\x01\0\x01\0\0")), exif(o), seg(0xe1, enc("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>XMPSECRET</x:xmpmeta>")),
    seg(0xed, enc("Photoshop 3.0\0IPTCSECRET")), seg(0xfe, enc("COMMENTSECRET")), seg(0xe2, enc("ICC_PROFILE\0\x01\x01PROFILEBYTES")),
    seg(0xdb, new Uint8Array(65)), seg(0xc0, Uint8Array.of(8, 0, 2, 0, 4, 1, 1, 0x11, 0)), seg(0xc4, new Uint8Array(20)),
    seg(0xda, Uint8Array.of(1, 1, 0, 0, 63, 0)), SCAN, Uint8Array.of(0xff, 0xd9), enc("TRAILERSECRET"));
}
const crc = new Uint8Array(4);
const chunk = (t, d) => { const h = new Uint8Array(8); new DataView(h.buffer).setUint32(0, d.length); h.set(enc(t), 4); return cat(h, d, crc); };
const ihdr = (() => { const d = new Uint8Array(13); new DataView(d.buffer).setUint32(0, 7); new DataView(d.buffer).setUint32(4, 5); return d; })();
export const png = () => cat(Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), chunk("IHDR", ihdr), chunk("sRGB", Uint8Array.of(0)), chunk("tEXt", enc("GPS\0LOCSECRET")),
  chunk("eXIf", enc("EXIFSECRET")), chunk("tIME", new Uint8Array(7)), chunk("IDAT", enc("PIXELDATA")), chunk("IEND", new Uint8Array(0)), enc("TRAILERSECRET"));
// A made-up PNG with a transparency chunk, as a crest with a clear background has.
export const pngTransparent = () => cat(Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), chunk("IHDR", ihdr), chunk("tRNS", enc("ALPHAVALUES")), chunk("tEXt", enc("GPS\0LOCSECRET")), chunk("IDAT", enc("PIXELDATA")), chunk("IEND", new Uint8Array(0)));
const le32 = n => { const a = new Uint8Array(4); new DataView(a.buffer).setUint32(0, n, true); return a; };
const wchunk = (t, d) => cat(enc(t), le32(d.length), d, d.length & 1 ? Uint8Array.of(0) : new Uint8Array(0));
export const webp = (o = 1, extended = true) => {
  const vp8x = Uint8Array.of(0x1c, 0, 0, 0, 9, 0, 0, 4, 0, 0);       // flags: ICC, EXIF, XMP set; 10 x 5
  const body = cat(enc("WEBP"), extended ? wchunk("VP8X", vp8x) : new Uint8Array(0), wchunk("ICCP", enc("ICCPROFILE")), wchunk("VP8L", cat(Uint8Array.of(0x2f), le32(9 | (4 << 14)), enc("DATA"))),
    wchunk("EXIF", cat(Uint8Array.of(0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0, 0, 0), enc("GPSSECRET"))), wchunk("XMP ", enc("XMPSECRET")));
  return cat(enc("RIFF"), le32(body.length), body);
};


// An R2 look-alike held in memory.
export function fakeBucket() {
  const m = new Map();
  return { m, put: async (k, v, o) => { m.set(k, { v, o }); }, get: async k => m.has(k) ? { body: m.get(k).v } : null, delete: async k => { m.delete(k); } };
}
