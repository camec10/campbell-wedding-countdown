// Tests for the admin Photos screen: WS-AD-6, WS-PH-3, WS-PH-8, WS-PH-10, WS-SC-1, WS-SC-3, WS-SC-4 (made-up images only).
import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "../site/worker/index.mjs";
import { listAll } from "../site/worker/photos.mjs";
import { knownSlots, slug } from "../site/worker/photo-slots.mjs";
import { saveSection } from "../site/worker/details.mjs";
import { makeDb, makeAccess } from "./helpers.mjs";
import { enc, has, jpeg, png, fakeBucket } from "./photo-fixtures.mjs";

import { photosPage, GROUPS, groupSlug } from "../site/worker/photos-views.mjs";

// The Photos screen opens to a gallery of pages and shows one page at a time: these join every page so a test can look at all the places together.
const everyPage = args => GROUPS.map(g => photosPage({ ...args, page: groupSlug(g) })).join("\n");
const allPages = async s => (await Promise.all(GROUPS.map(async g => (await s.call(`/api/admin/photos?page=${groupSlug(g)}`)).text()))).join("\n");

const ORIGIN = "https://wedding.test";
const NOW = 1_800_000_000;

async function setup() {
  const access = await makeAccess();
  const env = { DB: makeDb(), PHOTOS: fakeBucket(), VISITOR_SALT: "s", ...access.env };
  await saveSection(env.DB, "party", [{ name: "Jenna", role: "Bride" }, { name: "Alex & Sam", role: "Parents" }]);
  await saveSection(env.DB, "accommodation", [{ heading: "Villa Rental", name: "Villa Test" }]);
  await saveSection(env.DB, "attire", [{ event: "Wedding Day", look: "Black Tie", line: "Formal", date: "July 14" }]);
  const token = await access.sign();
  const call = (path, { method = "GET", form, data, jwt = token, origin = ORIGIN, headers = {} } = {}) =>
    handle(new Request(ORIGIN + path, { method, body: form ?? (data === undefined ? undefined : new URLSearchParams(data).toString()),
      headers: { ...(data !== undefined ? { "content-type": "application/x-www-form-urlencoded" } : {}), ...(origin ? { origin } : {}), ...(jwt ? { "cf-access-jwt-assertion": jwt } : {}), ...headers } }), env, NOW, access.deps);
  // Uploads a file (bytes) to a slot with alt text through the real form route.
  const upload = (bytes, { slot = "home", alt = "Two people in Florence", name = "a.jpg", jwt } = {}) => {
    const form = new FormData(); form.set("slot", slot); form.set("alt", alt); form.set("photo", new Blob([bytes]), name);
    return call("/api/admin/photos/upload", { method: "POST", form, jwt });
  };
  return { env, call, upload };
}
const loc = r => r.headers.get("location");

test("slots come from the saved details: Home, each accommodation block, each person, each attire event", async () => {
  const s = await setup();
  const slots = await knownSlots(s.env.DB, true), ids = slots.map(x => x.id);
  assert.deepEqual(ids.slice(0, 3), ["home", "crest", "monogram"]);
  assert.match(slots[2].label, /footer/, "the monogram place says where it shows");
  assert.deepEqual(ids.slice(3, 6), ["accommodation:villa-test", "party:jenna", "party:alex-sam"]);
  assert.ok(ids.includes("attire:wedding-day"));
  assert.equal(ids.filter(id => id === "map").length, 1, "one Things To Do map place (WS-PH-7)");
  assert.equal(slots.find(x => x.id === "map").limit, 1);
  assert.equal(new Set(ids).size, ids.length, "ids are unique");
  assert.equal(slug("Al Fresco Dinner & Wine Tasting"), "al-fresco-dinner-wine-tasting");
  const limit = id => slots.find(x => x.id === id).limit;
  assert.deepEqual([limit("home"), limit("crest"), limit("monogram"), limit("accommodation:villa-test"), limit("party:jenna"), limit("attire:wedding-day")], [8, 1, 1, 5, 1, 8]);
  await saveSection(s.env.DB, "party", [{ name: "Zed", role: "Friend" }]);
  assert.ok((await knownSlots(s.env.DB, true)).some(x => x.id === "party:zed") && !(await knownSlots(s.env.DB, true)).some(x => x.id === "party:jenna"), "a saved change shows at once");
  assert.equal((await knownSlots(s.env.DB)).some(x => x.id.startsWith("party:")), false, "no party places while the Wedding Party page is hidden (WS-PG-12)");
  assert.ok((await knownSlots(s.env.DB, false)).some(x => x.id === "map"), "the map place stays with the party switch off");
  assert.equal((await knownSlots(s.env.DB, false)).length, ids.length - 2, "switch off drops only the party places");
});
test("Villa photos: the accommodation place takes five pictures and then refuses a sixth", async () => {
  const s = await setup();
  const ok = await s.upload(jpeg(), { slot: "accommodation:villa-test", alt: "The villa" });
  assert.equal(ok.status, 303);
  assert.match(await await allPages(s), /Guest Accommodation: Villa Test/);
  for (let i = 0; i < 4; i++) assert.equal((await s.upload(jpeg(), { slot: "accommodation:villa-test", alt: `More ${i}` })).status, 303);
  const again = await s.upload(jpeg(), { slot: "accommodation:villa-test", alt: "Again" });
  assert.equal(again.status, 400); assert.match(await again.text(), /holds at most 5 photos/);
});
test("sign-in and origin: no token gets 401 and nothing stored; a cross-site post gets 403", async () => {
  const s = await setup();
  assert.equal((await s.call("/api/admin/photos", { jwt: null })).status, 401);
  assert.equal((await s.upload(jpeg(), { jwt: "" })).status, 401);
  const form = new FormData(); form.set("slot", "home"); form.set("alt", "x"); form.set("photo", new Blob([jpeg()]), "a.jpg");
  assert.equal((await s.call("/api/admin/photos/upload", { method: "POST", form, origin: "https://evil.example" })).status, 403);
  assert.equal(s.env.PHOTOS.m.size, 0);
});
test("upload through the form: cleaned, stored, listed with previews under the admin", async () => {
  const s = await setup();
  const res = await s.upload(jpeg(6));
  assert.equal(res.status, 303); assert.equal(loc(res), "/api/admin/photos?page=welcome&done=added&slot=home#slot-home");
  const [row] = await listAll(s.env.DB);
  assert.equal(has(s.env.PHOTOS.m.get(`p/${row.name}`).v, "GPSLAT"), false);
  const page = await allPages(s);
  assert.match(await (await s.call(loc(res).replace(/#.*/, ""))).text(), /id="slot-home" open>[\s\S]*Photo uploaded\. Location and camera details were removed\./, "back on the page, with the place open and the notice inside it");
  assert.match(page, /Photo uploaded|Home carousel/);
  assert.match(await (await s.call("/api/admin/photos?done=added")).text(), /Photo uploaded\. Location and camera details were removed\./);
  assert.match(page, /Home carousel/); assert.doesNotMatch(page, /Wedding Party/, "hidden while the page is hidden");
  assert.match(page, new RegExp(`/api/admin/photos/file/${row.name}`));
  assert.match(page, /enctype="multipart\/form-data"/);
  const pic = await s.call(`/api/admin/photos/file/${row.name}`);
  assert.equal(pic.status, 200); assert.equal(pic.headers.get("content-type"), "image/jpeg");
  assert.equal(pic.headers.get("cache-control"), "private, max-age=3600");
  assert.equal((await s.call("/api/admin/photos/file/nope.jpg")).status, 404);
});
test("refusals show a plain message and store nothing", async () => {
  const s = await setup();
  const msg = async (res, re, status = 400) => { assert.equal(res.status, status); assert.match(await res.text(), re); };
  await msg(await s.upload(enc("not an image")), /Only JPEG, PNG and WebP/);
  await msg(await s.upload(jpeg(), { alt: "   " }), /alt text/);
  await msg(await s.upload(jpeg(), { slot: "party:nobody" }), /where the photo goes/);
  await msg(await s.upload(new Uint8Array(0)), /empty/);
  const none = new FormData(); none.set("slot", "home"); none.set("alt", "x");
  await msg(await s.call("/api/admin/photos/upload", { method: "POST", form: none }), /Choose a photo/);
  const big = new FormData(); big.set("slot", "home"); big.set("alt", "x"); big.set("photo", new Blob([jpeg()]), "a.jpg");
  await msg(await s.call("/api/admin/photos/upload", { method: "POST", form: big, headers: { "content-length": String(30 * 1024 * 1024) } }), /over 25 MB/, 413);
  assert.equal(s.env.PHOTOS.m.size, 0); assert.equal((await listAll(s.env.DB)).length, 0);
  await msg(await s.upload(jpeg(), { slot: "party:jenna" }), /where the photo goes/);
  await s.upload(jpeg(), { slot: "accommodation:villa-test" });
  assert.equal(s.env.PHOTOS.m.size, 1);
});
test("edit alt text and focus, move up and down, delete (WS-PH-8)", async () => {
  const s = await setup();
  await s.upload(jpeg(), { alt: "First" }); await s.upload(png(), { alt: "Second", name: "b.png" });
  let [a, b] = await listAll(s.env.DB);
  let res = await s.call("/api/admin/photos/update", { method: "POST", data: { id: a.id, alt: "<b>One</b>", focus_x: "20", focus_y: "999" } });
  assert.equal(loc(res), "/api/admin/photos?page=welcome&done=saved&slot=home#slot-home");
  [a, b] = await listAll(s.env.DB);
  assert.equal(a.alt, "<b>One</b>"); assert.equal(a.focus_x, 20); assert.equal(a.focus_y, 100);
  const page = await await allPages(s);
  assert.ok(!page.includes("<b>One</b>") && page.includes("&lt;b&gt;One&lt;/b&gt;"), "alt text is shown as text");
  const bad = await s.call("/api/admin/photos/update", { method: "POST", data: { id: a.id, alt: " ", focus_x: "1", focus_y: "1" } });
  assert.equal(bad.status, 400); assert.match(await bad.text(), /alt text/);
  await s.call("/api/admin/photos/move", { method: "POST", data: { id: a.id, dir: "down" } });
  assert.deepEqual((await listAll(s.env.DB)).map(p => p.alt), ["Second", "<b>One</b>"]);
  await s.call("/api/admin/photos/move", { method: "POST", data: { id: a.id, dir: "down" } });
  assert.deepEqual((await listAll(s.env.DB)).map(p => p.alt), ["Second", "<b>One</b>"], "the last photo stays last");
  res = await s.call("/api/admin/photos/delete", { method: "POST", data: { id: b.id } });
  assert.equal(loc(res), "/api/admin/photos?page=welcome&done=deleted&slot=home#slot-home");
  assert.equal(s.env.PHOTOS.m.size, 1); assert.equal((await listAll(s.env.DB)).length, 1);
  assert.match(await await allPages(s), /data-confirm="Delete this photo/);
  assert.equal((await await allPages(s)).match(/formnovalidate/g).length, 3, "Move and Delete are not blocked by an empty alt field in the browser");
});
test("replace keeps the place, alt text and focus, and removes the old picture", async () => {
  const s = await setup();
  await s.upload(jpeg(), { alt: "Keep me" });
  const [before] = await listAll(s.env.DB);
  await s.call("/api/admin/photos/update", { method: "POST", data: { id: before.id, alt: "Keep me", focus_x: "10", focus_y: "90" } });
  const form = new FormData(); form.set("id", before.id); form.set("photo", new Blob([png()]), "n.png");
  const res = await s.call("/api/admin/photos/replace", { method: "POST", form });
  assert.equal(loc(res), "/api/admin/photos?page=welcome&done=replaced&slot=home#slot-home");
  const [after] = await listAll(s.env.DB);
  assert.equal(after.id, before.id); assert.equal(after.alt, "Keep me"); assert.equal(after.focus_x, 10);
  assert.notEqual(after.name, before.name); assert.equal(after.type, "image/png");
  assert.deepEqual([...s.env.PHOTOS.m.keys()], [`p/${after.name}`]);
  const bad = new FormData(); bad.set("id", before.id); bad.set("photo", new Blob([enc("nope")]), "n.txt");
  assert.equal((await s.call("/api/admin/photos/replace", { method: "POST", form: bad })).status, 400);
  assert.deepEqual([...s.env.PHOTOS.m.keys()], [`p/${after.name}`], "a refused replacement changes nothing");
});
test("photos in a place that is no longer on a page can be edited or deleted but not added to", async () => {
  const s = await setup();
  await s.upload(jpeg(), { slot: "accommodation:villa-test" });
  await saveSection(s.env.DB, "accommodation", [{ heading: "Villa Rental", name: "Another" }]);
  const page = await await allPages(s);
  assert.match(page, /accommodation:villa-test \(no longer on a page\)/);
  assert.match(page, /not on any page now/);
  assert.equal((page.match(/name="slot" value="accommodation:villa-test"/g) || []).length, 0);
  assert.match(page, /\/api\/admin\/photos\/delete/);
});

test("WS-AD-6: a picture narrower than its place needs gets a plain warning, a big enough one does not", async () => {
    const { minWidth } = await import("../site/worker/photos.mjs");
  assert.deepEqual(["home", "accommodation:villa", "attire:x", "party:jenna", "map"].map(minWidth), [2400, 2000, 2000, 500, 1600]);
  const row = (slot, width) => ({ id: "i", name: "n.jpg", slot, alt: "A", focus_x: 50, focus_y: 50, width, height: 1000, bytes: 1000 });
  const page = (slot, width) => everyPage({ slots: [{ id: slot, label: "L", limit: 8 }], photos: [row(slot, width)], usage: { photos: 1, bytes: 1000 } });
  assert.match(page("home", 1200), /only 1200 px wide[^<]*at least 2400 px wide/);
  assert.doesNotMatch(page("home", 4032), /only \d+ px wide/);
  assert.match(page("party:jenna", 300), /only 300 px wide/);
  assert.doesNotMatch(page("party:jenna", 800), /only \d+ px wide/);
});

test("WS-PH-7, WS-PG-15: each saved vendor gets one photo place named after its id", async () => {
  const s = await setup();
  await saveSection(s.env.DB, "vendors", [{ type: "Florist", name: "Test Blooms", id: "test-blooms" }]);
  const slot = (await knownSlots(s.env.DB)).find(x => x.id === "vendor:test-blooms");
  assert.deepEqual([slot.limit, slot.label], [1, "Vendors: Test Blooms (Florist)"]);
  assert.equal((await s.upload(jpeg(), { slot: "vendor:test-blooms" })).status, 303);
  assert.equal((await s.upload(jpeg(), { slot: "vendor:test-blooms" })).status, 400, "a vendor holds one photo");
});

test("WS-AD-6: photos open to a gallery of pages in menu order, empty pages left out; each page folds its places to one line", async () => {
  const slots = [["map", "Things To Do: map"], ["vendor:a", "Vendors: A (Florist)"], ["home", "Home carousel"], ["crest", "Crest"], ["monogram", "Monogram"]].map(([id, label]) => ({ id, label, limit: 1 }));
  const photos = [{ id: "p1", name: "one.jpg", slot: "home", alt: "A", focus_x: 50, focus_y: 50, width: 3000, height: 2000, bytes: 1000 }];
  const gallery = photosPage({ slots, photos, usage: { photos: 1, bytes: 1000 } });
  const titles = [...gallery.matchAll(/<span class="card-title">([^<]*)</g)].map(m => m[1]);
  assert.deepEqual(titles, ["Welcome", "Vendors", "Things To Do"]);
  assert.match(gallery, /1 of 3 places filled/); assert.match(gallery, /2 still missing/); assert.match(gallery, /0 of 1 place filled/);
  assert.match(gallery, /href="\/api\/admin\/photos\?page=welcome"[^>]*><span class="card-thumb"><img src="\/api\/admin\/photos\/file\/one\.jpg" alt=""/, "the first photo is the thumbnail");
  assert.doesNotMatch(gallery, /photo-slot-admin|<form/, "the gallery holds no forms");
  const welcome = photosPage({ slots, photos, usage: { photos: 1, bytes: 1000 }, page: "welcome" });
  assert.equal((welcome.match(/<details class="photo-slot-admin"/g) || []).length, 3);
  assert.equal((welcome.match(/<details class="photo-slot-admin"[^>]* open/g) || []).length, 0, "folded until opened");
  assert.match(welcome, /1 photo<\/span>/); assert.match(welcome, /No photo yet/);
  assert.ok(welcome.indexOf("Home carousel") < welcome.indexOf("Monogram"));
  assert.match(welcome, /href="\/api\/admin\/details\?section=story"/, "a link across to the text");
  assert.match(photosPage({ slots, photos, usage: { photos: 1, bytes: 1000 }, page: "things-to-do" }), /<details class="photo-slot-admin"[^>]* open/, "a page with one place shows it open");
  assert.match(photosPage({ slots, photos, usage: { photos: 1, bytes: 1000 }, page: "welcome", open: "home", notice: "Saved." }), /id="slot-home" open><summary[\s\S]*?<p class="notice" role="status">Saved\.<\/p>/, "the notice sits inside the open place");
  assert.doesNotMatch(gallery + welcome, /<script/);
});
