// Tests for website photos (WS-PH-2 to WS-PH-10): metadata removal without re-encoding, storage, the public routes. Made-up images only.
import test from "node:test";
import assert from "node:assert/strict";
import { stripPhoto, stripJpeg, stripPng, stripWebp, sniff, dimensions, exifOrientation, PhotoError } from "../site/worker/photo-strip.mjs";
import { addPhoto, listSlot, listAll, updatePhoto, deletePhoto, usage, MAX_PHOTO_BYTES } from "../site/worker/photos.mjs";
import { handle, handleSite } from "../site/worker/index.mjs";
import { savePasscode } from "../site/worker/gate.mjs";
import { makeDb } from "./helpers.mjs";

const enc = s => new TextEncoder().encode(s);
const cat = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let a = 0; for (const x of p) { o.set(x, a); a += x.length; } return o; };
const has = (bytes, text) => Buffer.from(bytes).includes(Buffer.from(text));
const seg = (m, data) => cat(Uint8Array.of(0xff, m, (data.length + 2) >> 8, (data.length + 2) & 255), data);
// A made-up EXIF block with GPS-looking text, a camera name and an orientation tag.
const exif = o => seg(0xe1, cat(enc("Exif\0\0"), Uint8Array.of(0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 2, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0x88, 0x25, 0, 2, 0, 0, 0, 12, 0, 0, 0, 26, 0, 0, 0, 0), enc("GPSLAT-12.34 CAMERAMAKE-ZED")));
const SCAN = Uint8Array.of(0x12, 0x34, 0xff, 0x00, 0x56, 0xff, 0xd3, 0x78, 0x9a);   // includes a stuffed FF00 and a restart marker
// A made-up JPEG with metadata of every kind, a color profile and 4x2 pixels.
function jpeg(o = 1) {
  return cat(Uint8Array.of(0xff, 0xd8), seg(0xe0, enc("JFIF\0\x01\x01\0\0\x01\0\x01\0\0")), exif(o), seg(0xe1, enc("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>XMPSECRET</x:xmpmeta>")),
    seg(0xed, enc("Photoshop 3.0\0IPTCSECRET")), seg(0xfe, enc("COMMENTSECRET")), seg(0xe2, enc("ICC_PROFILE\0\x01\x01PROFILEBYTES")),
    seg(0xdb, new Uint8Array(65)), seg(0xc0, Uint8Array.of(8, 0, 2, 0, 4, 1, 1, 0x11, 0)), seg(0xc4, new Uint8Array(20)),
    seg(0xda, Uint8Array.of(1, 1, 0, 0, 63, 0)), SCAN, Uint8Array.of(0xff, 0xd9), enc("TRAILERSECRET"));
}
const crc = new Uint8Array(4);
const chunk = (t, d) => { const h = new Uint8Array(8); new DataView(h.buffer).setUint32(0, d.length); h.set(enc(t), 4); return cat(h, d, crc); };
const ihdr = (() => { const d = new Uint8Array(13); new DataView(d.buffer).setUint32(0, 7); new DataView(d.buffer).setUint32(4, 5); return d; })();
const png = () => cat(Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), chunk("IHDR", ihdr), chunk("sRGB", Uint8Array.of(0)), chunk("tEXt", enc("GPS\0LOCSECRET")),
  chunk("eXIf", enc("EXIFSECRET")), chunk("tIME", new Uint8Array(7)), chunk("IDAT", enc("PIXELDATA")), chunk("IEND", new Uint8Array(0)), enc("TRAILERSECRET"));
const le32 = n => { const a = new Uint8Array(4); new DataView(a.buffer).setUint32(0, n, true); return a; };
const wchunk = (t, d) => cat(enc(t), le32(d.length), d, d.length & 1 ? Uint8Array.of(0) : new Uint8Array(0));
const webp = (o = 1, extended = true) => {
  const vp8x = Uint8Array.of(0x1c, 0, 0, 0, 9, 0, 0, 4, 0, 0);       // flags: ICC, EXIF, XMP set; 10 x 5
  const body = cat(enc("WEBP"), extended ? wchunk("VP8X", vp8x) : new Uint8Array(0), wchunk("ICCP", enc("ICCPROFILE")), wchunk("VP8L", cat(Uint8Array.of(0x2f), le32(9 | (4 << 14)), enc("DATA"))),
    wchunk("EXIF", cat(Uint8Array.of(0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0, 0, 0), enc("GPSSECRET"))), wchunk("XMP ", enc("XMPSECRET")));
  return cat(enc("RIFF"), le32(body.length), body);
};

test("jpeg: all metadata goes, picture data and color profile stay byte for byte", () => {
  const out = stripJpeg(jpeg(1));
  for (const w of ["GPSLAT", "CAMERAMAKE", "XMPSECRET", "IPTCSECRET", "COMMENTSECRET", "TRAILERSECRET", "Exif", "JFIFX"]) assert.equal(has(out.bytes, w), false, w);
  assert.ok(has(out.bytes, "PROFILEBYTES") && has(out.bytes, "JFIF"));
  assert.ok(has(out.bytes, SCAN), "scan data identical");
  assert.deepEqual([...out.bytes.slice(-2)], [0xff, 0xd9]);
  assert.equal(out.orientation, 1);
});
test("jpeg: only the rotation flag survives, in a tiny EXIF block of its own", () => {
  const out = stripJpeg(jpeg(6));
  assert.equal(out.orientation, 6);
  assert.equal(has(out.bytes, "GPSLAT") || has(out.bytes, "CAMERAMAKE"), false);
  const at = Buffer.from(out.bytes).indexOf("Exif\0\0");
  assert.ok(at > 0);
  assert.equal(exifOrientation(out.bytes.subarray(at + 6)), 6);
  assert.equal(stripJpeg(out.bytes).orientation, 6, "stripping twice changes nothing");
  assert.deepEqual(stripJpeg(out.bytes).bytes, out.bytes);
});
test("jpeg: dimensions and damaged files", () => {
  assert.deepEqual(dimensions(stripJpeg(jpeg()).bytes), { width: 4, height: 2 });
  assert.throws(() => stripJpeg(jpeg().subarray(0, 60)), PhotoError);
  assert.throws(() => stripJpeg(Uint8Array.of(0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff)), PhotoError);
});
test("png: text, exif and time chunks go, picture chunks stay", () => {
  const out = stripPng(png());
  for (const w of ["LOCSECRET", "EXIFSECRET", "TRAILERSECRET", "tIME", "tEXt"]) assert.equal(has(out.bytes, w), false, w);
  assert.ok(has(out.bytes, "PIXELDATA") && has(out.bytes, "sRGB") && has(out.bytes, "IEND"));
  assert.deepEqual(dimensions(out.bytes), { width: 7, height: 5 });
  assert.throws(() => stripPng(png().subarray(0, 50)), PhotoError);
});
test("webp: exif and xmp go, flags and size are fixed, picture data stay", () => {
  const out = stripWebp(webp(1));
  for (const w of ["GPSSECRET", "XMPSECRET", "EXIF", "XMP "]) assert.equal(has(out.bytes, w), false, w);
  assert.ok(has(out.bytes, "ICCPROFILE") && has(out.bytes, "DATA"));
  assert.equal(new DataView(out.bytes.buffer, out.bytes.byteOffset).getUint32(4, true), out.bytes.length - 8);
  assert.equal(out.bytes[20] & 0x0c, 0);
  assert.deepEqual(dimensions(out.bytes), { width: 10, height: 5 });
});
test("webp: a rotation flag is kept alone; without an extended header it is refused", () => {
  const out = stripWebp(webp(8));
  assert.equal(out.orientation, 8);
  assert.equal(has(out.bytes, "GPSSECRET"), false);
  assert.equal(out.bytes[20] & 0x08, 0x08);
  assert.equal(stripWebp(out.bytes).orientation, 8);
  assert.throws(() => stripWebp(webp(6, false)), PhotoError);
  assert.equal(stripWebp(webp(1, false)).orientation, 1);
});
test("type comes from the bytes, other files are refused", () => {
  assert.equal(sniff(jpeg()), "jpeg"); assert.equal(sniff(png()), "png"); assert.equal(sniff(webp()), "webp");
  assert.equal(sniff(enc("<html>")), null);
  assert.throws(() => stripPhoto(enc("GIF89a....")), /Only JPEG, PNG and WebP/);
});

// An R2 look-alike held in memory.
function fakeBucket() {
  const m = new Map();
  return { m, put: async (k, v, o) => { m.set(k, { v, o }); }, get: async k => m.has(k) ? { body: m.get(k).v } : null, delete: async k => { m.delete(k); } };
}
const setup = () => ({ DB: makeDb(), PHOTOS: fakeBucket(), VISITOR_SALT: "s" });
const NOW = 1_800_000_000;
const get = (env, path) => handle(new Request("https://wedding.test" + path), env, NOW);

test("upload: stored clean under a random name, listed in order with alt text and focus", async () => {
  const env = setup();
  const a = await addPhoto(env, { bytes: jpeg(6), slot: "home", alt: "  Two people in Florence ", now: NOW });
  const b = await addPhoto(env, { bytes: png(), slot: "home", alt: "Second", now: NOW + 1 });
  assert.match(a.name, /^[a-f0-9]{32}\.jpg$/); assert.match(b.name, /\.png$/);
  assert.equal(has(env.PHOTOS.m.get(`p/${a.name}`).v, "GPSLAT"), false);
  assert.equal(env.PHOTOS.m.get(`p/${a.name}`).o.httpMetadata.contentType, "image/jpeg");
  await updatePhoto(env.DB, a.id, { alt: "Two people", focusX: 30, focusY: 150 });
  const list = await listSlot(env.DB, "home");
  assert.deepEqual(list.map(p => p.alt), ["Two people", "Second"]);
  assert.deepEqual(list[0], { src: `/api/photos/${a.name}`, alt: "Two people", focus: { x: 30, y: 100 }, width: 4, height: 2 });
  assert.deepEqual(Object.keys(list[1]).sort(), ["alt", "focus", "height", "src", "width"]);
  const all = await listAll(env.DB);
  assert.equal(JSON.stringify(all).includes("GPSLAT"), false);
  assert.equal((await usage(env.DB)).photos, 2);
});
test("upload: refusals leave nothing stored", async () => {
  const env = setup();
  const bad = async (args, re) => { await assert.rejects(addPhoto(env, { now: NOW, slot: "home", alt: "x", ...args }), re); };
  await bad({ bytes: enc("not a photo") }, /Only JPEG/);
  await bad({ bytes: jpeg(), alt: "  " }, /description/);
  await bad({ bytes: jpeg(), slot: "../x" }, /where/);
  await bad({ bytes: new Uint8Array(0) }, /empty/);
  await bad({ bytes: { byteLength: MAX_PHOTO_BYTES + 1 } }, /25 MB/);
  await bad({ bytes: jpeg().subarray(0, 50) }, /damaged/);
  assert.equal(env.PHOTOS.m.size, 0);
  assert.equal((await listAll(env.DB)).length, 0);
  for (let i = 0; i < 8; i++) await addPhoto(env, { bytes: jpeg(), slot: "home", alt: "x", now: NOW });
  await bad({ bytes: jpeg() }, /at most 8/);
  await addPhoto(env, { bytes: jpeg(), slot: "party:jenna", alt: "x", now: NOW });
});
test("upload: a failed record removes the object again", async () => {
  const env = setup();
  const real = env.DB.prepare;
  env.DB.prepare = q => q.startsWith("INSERT INTO photos") ? { bind: () => ({ run: async () => { throw new Error("db down"); } }) } : real(q);
  await assert.rejects(addPhoto(env, { bytes: jpeg(), slot: "home", alt: "x", now: NOW }), /db down/);
  assert.equal(env.PHOTOS.m.size, 0);
});
test("delete removes the row and the object", async () => {
  const env = setup();
  const a = await addPhoto(env, { bytes: jpeg(), slot: "home", alt: "x", now: NOW });
  assert.equal(await deletePhoto(env, a.id), true);
  assert.equal(env.PHOTOS.m.size, 0);
  assert.equal((await listAll(env.DB)).length, 0);
  assert.equal(await deletePhoto(env, a.id), false);
});
test("public routes: picture, list, and refusals (WS-PH-5, WS-PH-6)", async () => {
  const env = setup();
  const a = await addPhoto(env, { bytes: jpeg(), slot: "home", alt: "Florence", now: NOW });
  const pic = await get(env, `/api/photos/${a.name}`);
  assert.equal(pic.status, 200);
  assert.equal(pic.headers.get("content-type"), "image/jpeg");
  assert.equal(pic.headers.get("cache-control"), "public, max-age=31536000, immutable");
  assert.equal(pic.headers.get("x-content-type-options"), "nosniff");
  assert.equal(pic.headers.get("x-robots-tag"), "noindex, nofollow");
  assert.equal((await get(env, "/api/photos?slot=home")).headers.get("x-robots-tag"), "noindex, nofollow");
  assert.ok(pic.headers.get("content-security-policy").includes("img-src 'self'"));
  assert.equal((await get(env, "/api/photos/" + "0".repeat(32) + ".jpg")).status, 404);
  assert.equal((await get(env, "/api/photos/../secret")).status, 404);
  assert.equal((await get(env, "/api/photos/p/x.jpg")).status, 404);
  const list = await get(env, "/api/photos?slot=home");
  assert.equal(list.status, 200);
  assert.equal(list.headers.get("cache-control"), "public, max-age=60");
  assert.deepEqual((await list.json()).photos.map(p => p.alt), ["Florence"]);
  assert.deepEqual((await (await get(env, "/api/photos?slot=party:nobody")).json()).photos, []);
  assert.equal((await get(env, "/api/photos")).status, 400);
  assert.equal((await get(env, "/api/photos?slot=bad slot")).status, 400);
  const post = await handle(new Request("https://wedding.test/api/photos", { method: "POST", headers: { origin: "https://wedding.test" } }), env, NOW);
  assert.equal(post.status, 405);
});

test("photos are behind the guest passcode: refused without the cookie, served with it (WS-GT-1)", async () => {
  const env = setup();
  await savePasscode(env.DB, "Tuscan Sun 27", NOW);
  const a = await addPhoto(env, { bytes: jpeg(), slot: "home", alt: "Florence", now: NOW });
  const call = (path, init = {}) => handleSite(new Request("https://wedding.test" + path, init), env, NOW, {});
  for (const p of [`/api/photos/${a.name}`, "/api/photos?slot=home"]) assert.equal((await call(p)).status, 401, p);
  const unlock = await call("/api/unlock", { method: "POST", body: new URLSearchParams({ passcode: "Tuscan Sun 27" }).toString(),
    headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://wedding.test" } });
  const cookie = unlock.headers.get("set-cookie").split(";")[0];
  const pic = await call(`/api/photos/${a.name}`, { headers: { cookie } });
  assert.equal(pic.status, 200);
  assert.equal(pic.headers.get("content-type"), "image/jpeg");
  assert.deepEqual((await (await call("/api/photos?slot=home", { headers: { cookie } })).json()).photos.map(p => p.alt), ["Florence"]);
});
