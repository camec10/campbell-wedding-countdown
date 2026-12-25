// Tests for the wedding crest (WS-PH-11): the sign-in page shows it, the Home page shows it in place of the names, and nothing else is open without the passcode.
import test from "node:test";
import assert from "node:assert/strict";
import { handleSite } from "../site/worker/index.mjs";
import { savePasscode, isOpenPath } from "../site/worker/gate.mjs";
import { addPhoto, SLOT_RE } from "../site/worker/photos.mjs";
import { knownSlots } from "../site/worker/photo-slots.mjs";
import { fillPhotos } from "../site/photo-html.mjs";
import { home } from "../site/render.mjs";
import * as sample from "../site/sample/content.mjs";
import { makeDb } from "./helpers.mjs";
import { jpeg, png, pngTransparent, fakeBucket, has } from "./photo-fixtures.mjs";

const ORIGIN = "https://wedding.test", NOW = 1_800_000_000, PASSCODE = "tuscan sun";
async function setup() {
  const db = makeDb(), env = { DB: db, PHOTOS: fakeBucket(), VISITOR_SALT: "salt" };
  await savePasscode(db, PASSCODE, NOW);
  const origin = async () => new Response("<h1>page</h1>", { status: 200, headers: { "content-type": "text/html" } });
  const call = (path, { method = "GET", data, cookie } = {}) => handleSite(new Request(ORIGIN + path, { method, body: data === undefined ? undefined : new URLSearchParams(data).toString(),
    headers: { ...(data !== undefined ? { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN } : {}), ...(cookie ? { cookie } : {}) } }), env, NOW, { origin });
  const guest = async () => (await call("/api/unlock", { method: "POST", data: { passcode: PASSCODE } })).headers.get("set-cookie").split(";")[0];
  return { db, env, call, guest };
}

test("WS-PH-11: with no crest uploaded the sign-in page looks as before and /api/crest is a 404", async () => {
  const s = await setup();
  assert.doesNotMatch(await (await s.call("/unlock")).text(), /class="crest"/);
  assert.equal((await s.call("/api/crest")).status, 404);
});

test("WS-PH-11: an uploaded crest shows on the sign-in page and streams without the passcode, with its alt text", async () => {
  const s = await setup();
  await addPhoto(s.env, { bytes: png(), slot: "crest", alt: "Our <crest>", now: NOW });
  const html = await (await s.call("/unlock")).text();
  assert.match(html, /<img class="crest" src="\/api\/crest" alt="Our &lt;crest&gt;">/);
  assert.ok(html.indexOf('class="crest"') < html.indexOf("<h1"), "above the heading");
  const wrong = await s.call("/api/unlock", { method: "POST", data: { passcode: "nope" } });
  assert.match(await wrong.text(), /class="crest"/, "still there after a wrong passcode");
  const r = await s.call("/api/crest");
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), "image/png");
  assert.match(r.headers.get("x-robots-tag"), /noindex/);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  const bytes = new Uint8Array(await r.arrayBuffer());
  assert.ok(has(bytes, "PIXELDATA") && !has(bytes, "LOCSECRET"), "picture data kept, metadata gone");
  assert.equal((await s.call("/api/crest", { method: "POST", data: {} })).status, 405);
});

test("WS-PH-11: a PNG with a clear background keeps its transparency when uploaded", async () => {
  const s = await setup();
  await addPhoto(s.env, { bytes: pngTransparent(), slot: "crest", alt: "Crest", now: NOW });
  const [{ v }] = [...s.env.PHOTOS.m.values()];
  assert.ok(has(v, "tRNS") && has(v, "ALPHAVALUES") && has(v, "PIXELDATA"), "transparency chunk and picture data kept");
  assert.equal(has(v, "LOCSECRET"), false, "metadata still removed");
  assert.equal((await (await s.call("/api/crest")).arrayBuffer()).byteLength, v.length, "served as stored");
});

test("WS-PH-11: only the crest is open without the passcode; every other photo and list stays locked", async () => {
  const s = await setup();
  const crest = await addPhoto(s.env, { bytes: jpeg(), slot: "crest", alt: "Crest", now: NOW });
  const mono = await addPhoto(s.env, { bytes: jpeg(), slot: "monogram", alt: "Monogram", now: NOW });
  const home1 = await addPhoto(s.env, { bytes: jpeg(), slot: "home", alt: "Us", now: NOW });
  for (const p of [`/api/photos/${crest.name}`, `/api/photos/${mono.name}`, `/api/photos/${home1.name}`, "/api/photos?slot=crest", "/api/photos?slot=monogram", "/api/photos?slot=home", "/api/crest/x", "/api/crest.jpg"])
    assert.equal((await s.call(p)).status, 401, p);
  assert.equal((await s.call("/schedule")).status, 303, "pages stay behind the passcode");
  const cookie = await s.guest();
  assert.equal((await s.call(`/api/photos/${mono.name}`, { cookie })).status, 200, "a guest sees the monogram file");
  assert.ok(isOpenPath("/api/crest"));
  for (const p of ["/api/crest/", "/api/crest/x", "/api/photos", "/api/photos/x.jpg"]) assert.ok(p === "/api/crest/" || !isOpenPath(p), p);
});

test("WS-PH-11: the Home page shows the full crest in place of the names, only when one is uploaded; otherwise the names", async () => {
  const s = await setup();
  const cookie = await s.guest();
  const origin = async () => new Response(home(sample.SAMPLE), { status: 200, headers: { "content-type": "text/html" } });
  const get = async () => (await handleSite(new Request(ORIGIN + "/", { headers: { cookie } }), s.env, NOW, { origin })).text();
  let html = await get();
  assert.doesNotMatch(html, /home-crest/, "none uploaded: no crest");
  assert.match(html, /<h1 class="couple"><span>Jenna<\/span><span class="amp">&amp;<\/span><span>Cameron<\/span><\/h1>/, "none uploaded: the names as before");
  await addPhoto(s.env, { bytes: png(), slot: "crest", alt: "Crest", now: NOW });
  html = await get();
  assert.match(html, /<h1 class="couple couple-crest"><img class="home-crest" src="\/api\/crest" alt="Jenna &amp; Cameron"/, "the crest is the heading, the names are its alt text");
  assert.doesNotMatch(html, /<span class="amp">/, "the stacked names are replaced");
  const page = home(sample.SAMPLE);
  assert.ok(page.indexOf("<!--photos:home-crest-->") > page.indexOf("<!--photos:home-->") && page.indexOf("<!--photos:home-crest-->") < page.indexOf('class="when"'));
  assert.doesNotMatch(page, /photos:monogram/, "no monogram marker any more");
  assert.equal(fillPhotos("<!--photos:monogram-->", {}), "<p>The Campbell Wedding</p>", "no monogram: the footer text");
});

test("WS-LK-3/WS-PH-11: the footer shows the JC monogram on every page behind the passcode, the text line when none is uploaded, and the sign-in page keeps the text", async () => {
  const { layout } = await import("../site/worker/layout.mjs");
  const page = layout({ title: "Home", body: "<p>x</p>" });
  assert.match(page, /<footer class="site-footer"><!--photos:monogram--><\/footer>/);
  assert.match(fillPhotos(page, {}), /<footer class="site-footer"><p>The Campbell Wedding<\/p><\/footer>/, "none uploaded: the text line");
  const filled = fillPhotos(page, { monogram: [{ src: "/api/photos/" + "a".repeat(32) + ".png", alt: "JC", width: 500, height: 500, focus: { x: 50, y: 50 } }] });
  assert.match(filled, /<footer class="site-footer"><p class="footer-mono"><img class="footer-monogram" src="\/api\/photos\/a{32}\.png" alt="The Campbell Wedding" width="500" height="500"><\/p><\/footer>/);
  const bare = layout({ title: "Welcome", body: "", bare: true });
  assert.doesNotMatch(bare, /photos:monogram/);
  assert.match(bare, /<footer class="site-footer"><p>The Campbell Wedding<\/p><\/footer>/, "the sign-in page keeps the text footer, so the monogram stays behind the passcode");
  const s = await setup();
  await addPhoto(s.env, { bytes: png(), slot: "monogram", alt: "JC", now: NOW });
  assert.equal((await s.call("/schedule")).status, 303, "pages stay behind the passcode");
  assert.equal((await s.call("/api/photos?slot=monogram")).status, 401);
});

test("WS-PH-11: the admin offers a crest place and a monogram place (one photo each); the monogram is the footer of every page behind the passcode", async () => {
  const s = await setup();
  const slots = await knownSlots(s.db);
  assert.equal(slots.find(x => x.id === "crest").limit, 1);
  const mono = slots.find(x => x.id === "monogram");
  assert.equal(mono.limit, 1);
  assert.match(mono.label, /footer/);
  assert.ok(SLOT_RE.test("crest") && SLOT_RE.test("monogram"));
  await addPhoto(s.env, { bytes: jpeg(), slot: "crest", alt: "A", now: NOW });
  await assert.rejects(addPhoto(s.env, { bytes: jpeg(), slot: "crest", alt: "B", now: NOW }), /holds one photo/);
});

test("WS-PH-11: the admin Photos screen warns that the crest is visible to anyone", async () => {
  const { photosPage } = await import("../site/worker/photos-views.mjs");
  const s = await setup();
  const slots = await knownSlots(s.db);
  const { GROUPS, groupSlug } = await import("../site/worker/photos-views.mjs");
  const html = GROUPS.map(g => photosPage({ slots, photos: [], usage: { photos: 0, bytes: 0, warn: false }, page: groupSlug(g) })).join("\n");
  assert.equal((html.match(/even without the passcode/g) || []).length, 1, "once, on the crest only");
  assert.ok(html.indexOf("even without the passcode") > html.indexOf("Wedding crest"));
  assert.ok(html.indexOf("even without the passcode") < html.indexOf("Things To Do page"), "inside the Sign-in page group");
});

test("WS-LK-3: Worker-rendered pages (the RSVP form, error pages, 404) get the header crest, or the text title when none is uploaded, never an empty header", async () => {
  const s = await setup();
  const cookie = await s.guest();
  const header = async (path, init = {}) => { const r = await s.call(path, { cookie, ...init }); const h = await r.text(); assert.doesNotMatch(h, /<!--photos:crest-->/, path); return h.match(/<header class="site-header">\s*(<a [^>]*>.*?<\/a>)/s)?.[1]; };
  assert.equal(await header("/api/rsvp/new"), '<a class="site-title" href="/">The Campbell Wedding</a>');
  assert.equal(await header("/api/lookup", { method: "POST", data: { query: "" } }), '<a class="site-title" href="/">The Campbell Wedding</a>', "an error page (400)");
  await addPhoto(s.env, { bytes: png(), slot: "crest", alt: "Our crest", now: NOW });
  assert.match(await header("/api/rsvp/new"), /^<a class="site-title crest-link" href="\/"><img class="header-crest [^"]*" src="\/api\/crest" alt="Our crest"><\/a>$/);
});

test("WS-LK-3/WS-PG-10: the not-found page (a 404 from the static files) gets the header crest filled in too", async () => {
  const s = await setup();
  await addPhoto(s.env, { bytes: png(), slot: "crest", alt: "Our crest", now: NOW });
  const origin = async () => new Response('<header class="site-header">\n  <!--photos:crest-->\n</header>', { status: 404, headers: { "content-type": "text/html" } });
  const r = await handleSite(new Request(ORIGIN + "/nowhere", { headers: { cookie: await s.guest() } }), s.env, NOW, { origin });
  assert.equal(r.status, 404);
  assert.match(await r.text(), /<img class="header-crest [^"]*" src="\/api\/crest" alt="Our crest">/);
});

test("WS-LK-4: the open menu shows the crest at its top right when one is uploaded, nothing when none, and the close button stays", async () => {
  const s = await setup();
  const cookie = await s.guest();
  const menu = async () => (await (await s.call("/api/rsvp/new", { cookie })).text());
  const before = await menu();
  assert.doesNotMatch(before, /menu-crest/, "no crest uploaded: no picture, no marker left over");
  assert.match(before, /class="menu-close"/);
  await addPhoto(s.env, { bytes: png(), slot: "crest", alt: "Our crest", now: NOW });
  const after = await menu();
  assert.match(after, /<img class="menu-crest" src="\/api\/crest" alt="" aria-hidden="true">/);
  assert.ok(after.indexOf("menu-close") < after.indexOf('class="menu-crest"') && after.indexOf('class="menu-crest"') < after.indexOf('class="menu-head"'));
  const css = (await import("node:fs")).readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.js \.menu-crest \{[^}]*position: absolute; top: 76px; right: 32px/, "pinned under the close button, top right");
  assert.match(css, /\.menu-button, \.menu-close, \.menu-head, \.menu-crest \{ display: none; \}/, "hidden on desktop and without scripts");
});

test("WS-PH-11: every page links /api/crest-icon as its tab, bookmark and home-screen icon, also the sign-in page", async () => {
  const { layout } = await import("../site/worker/layout.mjs");
  const html = layout({ title: "Schedule", body: "" });
  assert.match(html, /<link rel="icon" type="image\/png" sizes="192x192" href="\/api\/crest-icon">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\/api\/crest-icon\?solid=1">/);
});

test("WS-PH-11: /api/crest-icon is open and read only; it is the monogram resized, else the crest; the full monogram never leaves the passcode", async () => {
  const s = await setup();
  assert.equal((await s.call("/api/crest-icon")).status, 404);
  assert.equal((await s.call("/api/crest-icon", { method: "POST", data: { a: "b" } })).status, 405);
  const crest = await addPhoto(s.env, { bytes: png(), slot: "crest", alt: "c", now: NOW });
  const plain = await s.call("/api/crest-icon");
  assert.equal(plain.status, 200, "no binding: the crest itself");
  let seen = null;
  const binding = fail => ({ input: stream => ({ transform: o => ({ output: async () => { if (fail) throw new Error("boom"); if (!/^(#[0-9a-f]{6}|rgba?\([0-9, .]+\))$/i.test(o.background)) throw new Error("bad background " + o.background); seen = { ...o, stream }; return { response: () => new Response("tiny", { headers: { "content-type": "image/png" } }) }; } }) }) });
  s.env.IMAGES = binding(false);
  assert.equal(await (await s.call("/api/crest-icon")).text(), "tiny", "the crest, resized");
  assert.deepEqual([seen.width, seen.height, seen.fit, seen.background], [192, 192, "pad", "rgba(0,0,0,0)"]);
  await s.call("/api/crest-icon?solid=1"); assert.equal(seen.background, "#ffffff", "the home-screen icon is on white");
  const mono = await addPhoto(s.env, { bytes: jpeg(), slot: "monogram", alt: "JC", now: NOW });
  const r = await s.call("/api/crest-icon");
  assert.equal(await r.text(), "tiny", "the monogram, resized");
  assert.equal((await s.call(`/api/photos/${mono.name}`)).status, 401, "its own file is still behind the passcode");
  // a service that refuses the clear background still gets the monogram, on white, never the full-size picture
  s.env.IMAGES = { input: stream => binding(false).input(stream), };
  const refusesClear = { input: stream => ({ transform: o => ({ output: async () => { if (o.background !== "#ffffff") throw new Error("refused"); return { response: () => new Response("white", { headers: { "content-type": "image/png" } }) }; } }) }) };
  s.env.IMAGES = refusesClear;
  assert.equal(await (await s.call("/api/crest-icon")).text(), "white", "clear refused: the monogram on white");
  s.env.IMAGES = binding(true);
  const fallback = await s.call("/api/crest-icon");
  assert.equal(fallback.status, 200);
  assert.equal(fallback.headers.get("content-type"), "image/png", "resizing failed: the crest (a PNG), never the full monogram (a JPEG)");
  assert.notEqual(await fallback.text(), "tiny");
  delete s.env.IMAGES;
  assert.equal((await s.call("/api/crest-icon")).headers.get("content-type"), "image/png", "no binding: the crest");
});

test("WS-INV-8: robots.txt lets search engines fetch the site icon while /api/ stays disallowed", async () => {
  const { ROBOTS_TXT } = await import("../site/pages.mjs");
  const star = ROBOTS_TXT.split("User-agent: *")[1];
  assert.ok(star.indexOf("Allow: /api/crest-icon") > -1 && star.indexOf("Allow: /api/crest-icon") < star.indexOf("Disallow: /api/"));
  assert.ok(star.includes("Allow: /api/crest$\n"), "the public crest picture, exactly, so the passcode page renders for Google");
  assert.ok(!/Allow: \/api\/(?!crest-icon\n|crest\$\n)/.test(star), "nothing else under /api/ is allowed");
});
