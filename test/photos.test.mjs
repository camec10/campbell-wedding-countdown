// Tests for website photos (WS-PH-2 to WS-PH-10): metadata removal without re-encoding, storage, the public routes. Made-up images only.
import { importDetails } from "../site/worker/details.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { stripPhoto, stripJpeg, stripPng, stripWebp, sniff, dimensions, exifOrientation, PhotoError } from "../site/worker/photo-strip.mjs";
import { addPhoto, listSlot, listAll, updatePhoto, deletePhoto, movePhoto, usage, MAX_PHOTO_BYTES, SLOT_RE, slotLimit } from "../site/worker/photos.mjs";
import { handle, handleSite } from "../site/worker/index.mjs";
import { savePasscode } from "../site/worker/gate.mjs";
import { makeDb } from "./helpers.mjs";
import { enc, cat, has, seg, jpeg, png, webp, fakeBucket, SCAN } from "./photo-fixtures.mjs";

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
test("usage warns at 60 photos or 8 GB (WS-PH-9)", async () => {
  const env = setup();
  const add = (n, bytes) => env.DB.sql.prepare("INSERT INTO photos (id, name, type, bytes, slot, position, alt, created_at) VALUES (?, ?, 'image/jpeg', ?, 'home', 0, 'x', 1)").run(`i${n}`, `${n}.jpg`, bytes);
  for (let i = 0; i < 59; i++) add(i, 1000);
  assert.deepEqual(await usage(env.DB), { photos: 59, bytes: 59000, warn: false });
  add(59, 1000);
  assert.equal((await usage(env.DB)).warn, true);
  env.DB.sql.exec("DELETE FROM photos");
  add(1, 8 * 1024 ** 3);
  assert.equal((await usage(env.DB)).warn, true);
});
test("move swaps neighbours and ignores the ends", async () => {
  const env = setup();
  const ids = [];
  for (const alt of ["a", "b", "c"]) ids.push((await addPhoto(env, { bytes: jpeg(), slot: "home", alt, now: NOW })).id);
  await movePhoto(env.DB, ids[2], "up");
  assert.deepEqual((await listSlot(env.DB, "home")).map(p => p.alt), ["a", "c", "b"]);
  await movePhoto(env.DB, ids[0], "up");
  assert.deepEqual((await listSlot(env.DB, "home")).map(p => p.alt), ["a", "c", "b"]);
  assert.equal(await movePhoto(env.DB, "missing", "up"), false);
});

test("the Worker fills photo markers in pages it serves, and fails to plain white (WS-PH-6, WS-LK-6)", async () => {
  const env = setup();
  await savePasscode(env.DB, "Tuscan Sun 27", NOW);
  const a = await addPhoto(env, { bytes: jpeg(), slot: "home", alt: "Florence <i>walk</i>", now: NOW });
  await addPhoto(env, { bytes: png(), slot: "home", alt: "Terrace", now: NOW + 1 });
  const page = '<main><!--photos:home--><h1>Hi</h1><ul><li><!--photos:party:jenna--></li></ul></main>';
  const origin = path => async () => path.endsWith(".js") ? new Response("var a;", { headers: { "content-type": "text/javascript" } })
    : new Response(page, { headers: { "content-type": "text/html", etag: '"x"', "content-length": String(page.length), "cache-control": "public, max-age=0, must-revalidate" } });
  const unlock = await handleSite(new Request("https://wedding.test/api/unlock", { method: "POST", body: new URLSearchParams({ passcode: "Tuscan Sun 27" }).toString(),
    headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://wedding.test" } }), env, NOW, {});
  const cookie = unlock.headers.get("set-cookie").split(";")[0];
  const call = (path, e = env) => handleSite(new Request("https://wedding.test" + path, { headers: { cookie } }), e, NOW, { origin: origin(path) });
  const res = await call("/rsvp");
  const html = await res.text();
  assert.match(html, new RegExp(`<div class="carousel"[\\s\\S]*src="/api/photos/${a.name}" alt="Florence &lt;i&gt;walk&lt;/i&gt;"`));
  assert.match(html, /<li><span class="photo-slot" aria-hidden="true"><\/span><\/li>/);
  assert.ok(!html.includes("<!--photos:"));
  assert.equal(res.headers.get("cache-control"), "no-cache"); assert.equal(res.headers.get("etag"), null); assert.equal(res.headers.get("content-length"), null);
  assert.match(res.headers.get("content-security-policy"), /img-src 'self'/);
  assert.equal(await (await call("/x.js")).text(), "var a;", "other files are untouched");
  const broken = { ...env, DB: { prepare: q => q.includes("FROM photos") ? { bind: () => ({ all: async () => { throw new Error("down"); } }) } : env.DB.prepare(q) } };
  const plain = await (await call("/rsvp", broken)).text();
  assert.ok(!plain.includes("<img") && !plain.includes("<!--photos:"), "a failed read leaves the slots plain white");
});

test("the map slot is a valid slot holding one photo; a second is refused (WS-PH-7)", async () => {
  const env = setup();
  assert.ok(SLOT_RE.test("map") && !SLOT_RE.test("map:x"));
  assert.equal(slotLimit("map"), 1);
  await addPhoto(env, { bytes: jpeg(), slot: "map", alt: "Map of Italy", now: NOW });
  await assert.rejects(() => addPhoto(env, { bytes: jpeg(), slot: "map", alt: "Again", now: NOW }), /holds one photo/);
});

test("an accommodation slot holds five photos and refuses a sixth (WS-PH-7)", async () => {
  const env = setup();
  assert.equal(slotLimit("accommodation:the-test-villa"), 5);
  for (let i = 0; i < 5; i++) await addPhoto(env, { bytes: jpeg(), slot: "accommodation:the-test-villa", alt: `Villa ${i}`, now: NOW });
  await assert.rejects(() => addPhoto(env, { bytes: jpeg(), slot: "accommodation:the-test-villa", alt: "Sixth", now: NOW }), /holds/);
});

test("the Villa photo shows on the Worker-rendered accommodation page, and the page stays uncached (WS-PG-4, WS-PH-6)", async () => {
  const env = setup();
  await savePasscode(env.DB, "Tuscan Sun 27", NOW);
  await importDetails(env.DB, JSON.stringify({ accommodation: [{ heading: "Villa Rental", name: "The Test Villa", address: "1 Sample Road" }] }), ["accommodation"]);
  const v = await addPhoto(env, { bytes: jpeg(), slot: "accommodation:the-test-villa", alt: "The villa", now: NOW });
  const unlock = await handleSite(new Request("https://wedding.test/api/unlock", { method: "POST", body: new URLSearchParams({ passcode: "Tuscan Sun 27" }).toString(),
    headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://wedding.test" } }), env, NOW, {});
  const cookie = unlock.headers.get("set-cookie").split(";")[0];
  const res = await handleSite(new Request("https://wedding.test/accommodation", { headers: { cookie } }), env, NOW, {});
  const html = await res.text();
  assert.match(html, new RegExp(`<img class="villa-photo fx-50 fy-50" src="/api/photos/${v.name}" alt="The villa"`));
  assert.ok(!html.includes("<!--photos:"));
  assert.match(res.headers.get("cache-control"), /no-store/);
});

test("the pages the Worker renders from the admin text (Home, Wedding Attire, FAQs, Things To Do) also get their photos filled in (WS-PG-2, WS-PG-6, WS-PH-6)", async () => {
  const env = setup();
  await savePasscode(env.DB, "Tuscan Sun 27", NOW);
  await importDetails(env.DB, JSON.stringify({ story: [{ subtitle: "s", story: "One." }], attire: [{ event: "Wedding Day", look: "Black Tie", line: "Formal" }],
    faqs: [{ question: "Q?", answer: "A." }], things: [{ name: "Place", region: "Region" }] }), ["story", "attire", "faqs", "things"]);
  const h = await addPhoto(env, { bytes: jpeg(), slot: "home", alt: "Home pic", now: NOW });
  const a = await addPhoto(env, { bytes: jpeg(), slot: "attire:wedding-day", alt: "Attire pic", now: NOW + 1 });
  const unlock = await handleSite(new Request("https://wedding.test/api/unlock", { method: "POST", body: new URLSearchParams({ passcode: "Tuscan Sun 27" }).toString(),
    headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://wedding.test" } }), env, NOW, {});
  const cookie = unlock.headers.get("set-cookie").split(";")[0];
  const get = async path => { const r = await handleSite(new Request("https://wedding.test" + path, { headers: { cookie } }), env, NOW, {}); return { r, html: await r.text() }; };
  const home = await get("/");
  assert.match(home.html, new RegExp(`src="/api/photos/${h.name}" alt="Home pic"`));
  const attire = await get("/attire");
  assert.match(attire.html, new RegExp(`src="/api/photos/${a.name}" alt="Attire pic"`));
  assert.doesNotMatch(attire.html, /Visuals to come/);
  for (const path of ["/", "/attire", "/faqs", "/things-to-do"]) {
    const { r, html } = await get(path);
    assert.equal(r.status, 200, path);
    assert.ok(!html.includes("<!--photos:"), `${path} has no unfilled marker`);
    assert.match(r.headers.get("cache-control"), /no-store|no-cache/, path);
  }
  assert.match((await get("/faqs")).html, /<details id="q">/);
});
