// Tests for the Schedule frame picture (WS-PG-3, WS-PH-7): a one-picture place in the admin, streamed to guests only, used as the border of each Schedule day.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handleSite } from "../site/worker/index.mjs";
import { savePasscode, isOpenPath } from "../site/worker/gate.mjs";
import { addPhoto, SLOT_RE, slotLimit, minWidth } from "../site/worker/photos.mjs";
import { knownSlots } from "../site/worker/photo-slots.mjs";
import { groupOf } from "../site/worker/photos-views.mjs";
import { makeDb } from "./helpers.mjs";
import { png, pngTransparent, fakeBucket, has } from "./photo-fixtures.mjs";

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

test("WS-PH-7: the Schedule frame is a one-picture place in the Schedule group of the admin", async () => {
  assert.ok(SLOT_RE.test("frame"));
  assert.equal(slotLimit("frame"), 1);
  assert.ok(minWidth("frame") <= 384, "a 384 px wide frame picture does not trigger the too-narrow warning");
  const s = await setup();
  const slots = await knownSlots(s.db, true), f = slots.filter(x => x.id === "frame");
  assert.equal(f.length, 1);
  assert.match(f[0].label, /Gold frame/);
  assert.equal(groupOf("frame"), "Schedule");
});

test("WS-PG-3: /api/frame is a 404 with nothing uploaded, streams the picture to a guest only, keeps its clear background, and is read only", async () => {
  const s = await setup();
  const cookie = await s.guest();
  assert.equal((await s.call("/api/frame", { cookie })).status, 404);
  await addPhoto(s.env, { bytes: pngTransparent(), slot: "frame", alt: "Frame", now: NOW });
  assert.equal((await s.call("/api/frame")).status, 401, "behind the passcode, unlike the crest");
  assert.equal(isOpenPath("/api/frame"), false);
  const r = await s.call("/api/frame", { cookie });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), "image/png");
  assert.match(r.headers.get("x-robots-tag"), /noindex/);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  const bytes = new Uint8Array(await r.arrayBuffer());
  assert.ok(has(bytes, "tRNS") && has(bytes, "PIXELDATA") && !has(bytes, "LOCSECRET"), "clear background and picture kept, metadata gone");
  assert.equal((await s.call("/api/frame", { method: "POST", data: {}, cookie })).status, 405);
  await assert.rejects(addPhoto(s.env, { bytes: png(), slot: "frame", alt: "Second", now: NOW }), /only|one|hold/i, "the place holds one picture");
});

test("WS-PG-3: the stylesheet lays the frame picture over each day box by its four corners, with a plain thin gold line when none is uploaded", () => {
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.day::after, \.story::after \{[^}]*border: 1px solid var\(--gold\)[^}]*border-image: url\("\/api\/frame"\) 37% 42% \/ 161px 136px stretch[^}]*pointer-events: none/);
  assert.match(css, /\.day, \.story \{[^}]*isolation: isolate[^}]*padding: 0 40px 40px; margin: 32px 0/);
  assert.doesNotMatch(css, /\.day, \.story \{[^}]*background/); // the fill is not on the whole box: it would show outside the frame's lines
  assert.match(css, /\.day::before, \.story::before \{[^}]*z-index: -1; inset: 27px 25px; background: var\(--gold-tint\)/); // inside the frame's thin lines only, behind the text
});

test("WS-PG-2 / WS-PG-4 / WS-PG-6 / WS-PG-15: on a desktop the Love Story box and the villa and attire photos are as wide as a day box, and vendors run two to a row", () => {
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  const desk = css.slice(css.indexOf("@media (min-width: 900px) {\n  .story"));
  assert.match(desk, /\.story \{ max-width: none; \}/);
  assert.match(desk, /main \.block > \.villa-photo[^{]*\{ max-width: none; \}/);
  assert.match(desk, /\.attire-photo:only-child \{[^}]*flex-basis: 100%/);
  assert.match(desk, /\.vendor-list \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(desk, /\.vendor:last-child:nth-child\(odd\) \{ grid-column: 1 \/ -1; \}/);
  assert.match(desk, /\.vendor-photo \{[^}]*width: 240px; height: 240px/);
  assert.doesNotMatch(css.slice(0, css.indexOf("@media (min-width: 900px) {\n  .story")), /\.story \{[^}]*max-width: none/); // phones keep their layout
});
