// Tests for the site details edited in the admin page: WS-AD-7, WS-PG-3 to WS-PG-5, WS-PG-9, WS-RS-2 (made-up data only).
import test from "node:test";
import assert from "node:assert/strict";
import { handleSite } from "../site/worker/index.mjs";
import { cleanSection, rowsFromForm, toDays, importDetails, loadDetails, saveSection, isDetailsPath, detailsResponse, sectionsFor, SECTIONS } from "../site/worker/details.mjs";
import { detailsPage } from "../site/worker/details-views.mjs";
import { SHOW_WEDDING_PARTY, pagesFor } from "../site/pages.mjs";
import { savePasscode } from "../site/worker/gate.mjs";
import { makeDb, makeAccess } from "./helpers.mjs";

const ORIGIN = "https://wedding.test";
const NOW = 1_800_000_000;

const EV = { name: "Welcome Drinks", date: "2030-06-01", time: "17:00", venue: "The Test Villa", address: "1 Sample Road, Testville", attire: "Casual", notes: "Bring a jacket" };

async function setup() {
  const access = await makeAccess();
  const db = makeDb();
  const env = { DB: db, VISITOR_SALT: "salt", ...access.env };
  await savePasscode(db, "Test Passcode 1", NOW);
  const deps = { ...access.deps, origin: async () => new Response("static", { status: 200 }) };
  const token = await access.sign();
  const call = (path, { method = "GET", data, headers = {} } = {}) => handleSite(new Request(ORIGIN + path, { method,
    body: data === undefined ? undefined : new URLSearchParams(data).toString(),
    headers: { ...(data !== undefined ? { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN } : {}), ...headers } }), env, NOW, deps);
  const admin = (path, o = {}) => call(path, { ...o, headers: { ...(o.headers || {}), "cf-access-jwt-assertion": token } });
  const unlock = await call("/api/unlock", { method: "POST", data: { passcode: "Test Passcode 1" } });
  const cookie = unlock.headers.get("set-cookie").split(";")[0];
  const guest = path => call(path, { headers: { cookie } });
  return { db, call, admin, guest };
}

test("WS-AD-7: rows are checked: needed fields, dates, times, links, lengths; nothing is accepted half-way", () => {
  assert.equal(cleanSection("events", [EV]).list.length, 1);
  for (const [bad, what] of [[{ ...EV, name: "" }, /“Event name” is needed/], [{ ...EV, date: "2030-02-30" }, /date like/], [{ ...EV, time: "5pm" }, /time like/],
    [{ ...EV, endTime: "16:00" }, /end time must be after/], [{ ...EV, mapUrl: "javascript:alert(1)" }, /https/], [{ ...EV, name: "x".repeat(121) }, /too long/],
    [{ ...EV, venue: "a\u0000b" }, /aren’t allowed/], [{ ...EV, venue: "two\nlines" }, /aren’t allowed/]])
    assert.match(cleanSection("events", [bad]).error, what);
  assert.match(cleanSection("accommodation", [{ heading: "H", name: "N", url: "http://insecure.example.com" }]).error, /https/);
  assert.match(cleanSection("party", [{ name: "A" }]).error, /“Role” is needed/);
  assert.deepEqual(cleanSection("party", [{}, { name: " ", role: "" }]).list, [], "empty rows are skipped");
  assert.ok(cleanSection("events", Array.from({ length: 61 }, (_, i) => ({ ...EV, name: `E${i}` }))).error);
  assert.ok(cleanSection("nope", []).error);
});

test("WS-PG-3: events get unique ids, are sorted, and group under a day heading with a 12-hour time (Italy local time, no conversion)", () => {
  const { list } = cleanSection("events", [{ ...EV, name: "Dinner", time: "20:00" }, EV, { ...EV, name: "Welcome Drinks", time: "09:05" }, { ...EV, name: "Next day", date: "2030-06-02", time: "00:30" }]);
  assert.deepEqual(list.map(e => e.id), ["2030-06-01-welcome-drinks-2", "2030-06-01-welcome-drinks", "2030-06-01-dinner", "2030-06-02-next-day"]);
  assert.equal(new Set(list.map(e => e.id)).size, 4);
  const days = toDays(list);
  assert.deepEqual(days.map(d => d.day), ["Saturday, June 1, 2030", "Sunday, June 2, 2030"]);
  assert.deepEqual(days[0].items.map(e => e.time), ["9:05 am", "5:00 pm", "8:00 pm"]);
  assert.equal(days[1].items[0].time, "12:30 am");
  assert.equal(days[0].items[1].start, "2030-06-01T17:00");
});

test("WS-AD-7: the form reads rows in order, skips ticked Remove rows and keeps the party order typed", () => {
  const rows = rowsFromForm("party", { "0_name": "B", "0_role": "r", "0_order": "2", "1_name": "A", "1_role": "r", "1_order": "1", "2_name": "Gone", "2_role": "r", "2_remove": "1", "3_name": "C", "3_role": "r" });
  assert.deepEqual(rows.filter(r => r.name).map(r => r.name), ["A", "B", "C"]);
});

test("WS-AD-7: the admin screen saves each section, shows errors with what was typed, and refuses without Access or from another site", async () => {
  const s = await setup();
  assert.equal((await s.call("/api/admin/details")).status, 401);
  assert.equal((await s.call("/api/admin/details/events", { method: "POST", data: {} })).status, 401);
  const page = await (await s.admin("/api/admin/details")).text();
  for (const t of ["Schedule", "Guest Accommodation", "Paste all details at once"]) assert.match(page, new RegExp(t));
  assert.doesNotMatch(page, /Wedding Party/, "the party editor is hidden while the switch is off (WS-PG-12)");
  const form = { "0_name": "Dinner <b>x</b>", "0_date": "2030-06-01", "0_time": "19:00", "0_venue": "Hall" };
  const bad = await s.admin("/api/admin/details/events", { method: "POST", data: { ...form, "0_date": "soon" } });
  assert.equal(bad.status, 400);
  const badHtml = await bad.text();
  assert.match(badHtml, /must be a date like/);
  assert.match(badHtml, /Dinner &lt;b&gt;x&lt;\/b&gt;/, "what was typed comes back, escaped");
  assert.deepEqual((await loadDetails(s.db)).events, []);
  const ok = await s.admin("/api/admin/details/events", { method: "POST", data: form });
  assert.equal(ok.status, 303);
  assert.equal((await loadDetails(s.db)).events[0].venue, "Hall");
  const other = await handleSite(new Request(ORIGIN + "/api/admin/details/events", { method: "POST", body: new URLSearchParams(form).toString(),
    headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://evil.test", "cf-access-jwt-assertion": await (await makeAccess()).sign() } }), { DB: s.db, VISITOR_SALT: "s", ...(await makeAccess()).env }, NOW);
  assert.ok(other.status >= 400);
});

test("WS-AD-7: pasting all details checks everything first and saves nothing when any part is wrong", async () => {
  const db = makeDb();
  const good = { events: [EV], accommodation: [{ heading: "House", name: "The Villa", url: "https://villa.example.com" }], party: [{ name: "A", role: "Bride" }] };
  assert.match((await importDetails(db, "nope")).error, /valid JSON/);
  assert.match((await importDetails(db, JSON.stringify({ ...good, party: [{ name: "A" }] }), sectionsFor(true))).error, /party/);
  assert.deepEqual(await loadDetails(db), { events: [], accommodation: [], party: [], vendors: [] });
  assert.ok((await importDetails(db, JSON.stringify(good), sectionsFor(true))).ok);
  const saved = await loadDetails(db);
  assert.equal(saved.events[0].id, "2030-06-01-welcome-drinks");
  assert.equal(saved.party[0].role, "Bride");
  assert.ok((await importDetails(db, "{}")).error);
});

test("WS-PG-3/4/5, WS-GT-1: the pages and calendar files come from the saved details, only after the passcode, with the security headers", async () => {
  const s = await setup();
  for (const p of ["/schedule", "/accommodation", "/wedding-party", "/calendar/x.ics"]) assert.equal((await s.call(p)).status, 303, p);
  assert.equal(SHOW_WEDDING_PARTY, false);
  const empty = await (await s.guest("/schedule")).text();
  assert.match(empty, /posted here soon/);
  await importDetails(s.db, JSON.stringify({ events: [EV], accommodation: [{ heading: "House Or Rental", name: "The Test Villa", address: "1 Sample Road" }], party: [{ name: "Alex <i>E</i>", role: "Bride" }] }), sectionsFor(true));
  const res = await s.guest("/schedule");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-security-policy"), /default-src 'self'/);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  const html = await res.text();
  assert.match(html, /noindex/);
  assert.match(html, /<h2 class="day-title">Saturday, June 1, 2030<\/h2>/);
  assert.match(html, /<p class="time">5:00 pm<\/p>/);
  assert.match(html, /href="\/calendar\/2030-06-01-welcome-drinks\.ics" download/);
  assert.match(html, /aria-current="page">Schedule/);
  assert.match(await (await s.guest("/accommodation")).text(), /The Test Villa/);
  assert.equal(isDetailsPath("/wedding-party"), false, "the switch is off: the Wedding Party address is not served by the Worker (WS-PG-12)");
  assert.equal((await s.guest("/wedding-party")).status, 200, "it goes on to the static files, which have no such page");
  assert.match(await (await detailsResponse(s.db, "/wedding-party", "GET", true)).text(), /Alex &lt;i&gt;E&lt;\/i&gt;/, "with the switch on it is served from the saved party");
  const ics = await s.guest("/calendar/2030-06-01-welcome-drinks.ics");
  assert.equal(ics.status, 200);
  assert.match(ics.headers.get("content-type"), /text\/calendar/);
  assert.match(await ics.text(), /DTSTART;TZID=Europe\/Rome:20300601T170000/);
  assert.equal((await s.guest("/calendar/nope.ics")).status, 404);
  assert.equal((await s.call("/schedule", { method: "POST", data: {}, headers: { cookie: "x" } })).status, 401);
  assert.ok(isDetailsPath("/schedule") && !isDetailsPath("/faqs") && !isDetailsPath("/calendar/../x.ics"));
});

test("WS-RS-2: the RSVP card lists the saved events, and nothing is listed before any are saved", async () => {
  const db = makeDb();
  const { summary } = await import("../site/worker/rsvp-views.mjs");
  await saveSection(db, "events", cleanSection("events", [EV]).list);
  const days = toDays((await loadDetails(db)).events);
  const withEvents = summary({ guests: [{ id: 1, name: "A" }], answers: { 1: true }, canEdit: true, days });
  assert.match(withEvents, /5:00 pm · Welcome Drinks/);
  assert.doesNotMatch(summary({ guests: [{ id: 1, name: "A" }], answers: { 1: true }, canEdit: true }), /Welcome Drinks/);
});

test("WS-INV-3/WS-PG-9: the schedule, addresses, accommodation and wedding party are not in the repository's content files", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const dir = new URL("../site/content/", import.meta.url);
  const files = readdirSync(dir);
  for (const f of ["events.mjs", "accommodation.mjs", "wedding-party.mjs"]) assert.ok(!files.includes(f), f);
  for (const f of files) assert.doesNotMatch(readFileSync(new URL(f, dir), "utf8"), /Via di Villa|EVENTS|WEDDING_PARTY|ACCOMMODATION/, f);
});

test("WS-AD-7: a full schedule (60 long events) and a large import are accepted, not cut off by the form size limit", async () => {
  const s = await setup();
  const long = "x".repeat(120);
  const data = {};
  for (let n = 0; n < 60; n++) Object.assign(data, { [`${n}_name`]: `Event ${n} ${long}`.slice(0, 120), [`${n}_date`]: "2030-06-01", [`${n}_time`]: `${String(n % 24).padStart(2, "0")}:00`,
    [`${n}_venue`]: long, [`${n}_address`]: "a".repeat(250), [`${n}_mapUrl`]: `https://maps.example.com/${"m".repeat(450)}`, [`${n}_attire`]: "b".repeat(300), [`${n}_notes`]: "c".repeat(1000) });
  assert.ok(new URLSearchParams(data).toString().length > 20000);
  const r1 = await s.admin("/api/admin/details/events", { method: "POST", data });
  assert.equal(r1.status, 303, (await r1.text()).match(/form-error[^>]*>([^<]*)/)?.[1]);
  assert.equal((await loadDetails(s.db)).events.length, 60);
  const json = JSON.stringify({ events: [], party: Array.from({ length: 40 }, (_, i) => ({ name: `P${i}`, role: "r".repeat(100) })), accommodation: [] });
  const big = JSON.stringify({ events: (await loadDetails(s.db)).events.slice(0, 40) });
  assert.ok(big.length > 20000 && big.length < 100000);
  assert.equal((await s.admin("/api/admin/details/import", { method: "POST", data: { json: big } })).status, 303);
  assert.equal((await s.admin("/api/admin/details/import", { method: "POST", data: { json: JSON.stringify({ events: [], accommodation: [] }) } })).status, 303);
  assert.deepEqual(await importDetails(s.db, json, sectionsFor(true)), { ok: true, sections: ["events", "accommodation", "party"] });
});

test("WS-AD-7/WS-PH-7: each wedding party person gets an id from their name, keeps it when renamed, and ids stay unique", async () => {
  const first = cleanSection("party", [{ name: "Zoë Example", role: "Bridesmaid" }, { name: "Zoe Example", role: "Guest" }, { name: "Sam", role: "Groom" }]).list;
  assert.deepEqual(first.map(p => p.id), ["zoe-example", "zoe-example-2", "sam"]);
  const renamed = cleanSection("party", [{ ...first[0], name: "Zoe Smith" }, { name: "New Person", role: "r", id: "<b>" }]).list;
  assert.deepEqual(renamed.map(p => p.id), ["zoe-example", "new-person"]);
  const s = await setup();
  const on = sectionsFor(true);
  assert.doesNotMatch(detailsPage({ lists: await loadDetails(s.db), sections: on }), /name="0_id"/);
  await importDetails(s.db, JSON.stringify({ party: first }), on);
  assert.match(detailsPage({ lists: await loadDetails(s.db), sections: on }), /name="0_id" value="zoe-example"/);
});

test("WS-PG-12: with the switch off the party editor is hidden, its save and import are ignored, and the saved party is kept", async () => {
  assert.equal(SHOW_WEDDING_PARTY, false);
  assert.deepEqual(SECTIONS, ["events", "accommodation", "vendors"]);
  const s = await setup();
  await saveSection(s.db, "party", cleanSection("party", [{ name: "Kept Person", role: "Guest" }]).list);
  const html = await (await s.admin("/api/admin/details")).text();
  assert.doesNotMatch(html, /Wedding Party|admin\/details\/party|Kept Person/);
  const save = await s.admin("/api/admin/details/party", { method: "POST", data: { "0_name": "Changed", "0_role": "r" } });
  assert.notEqual(save.status, 303, "the party form is not saved");
  assert.equal((await loadDetails(s.db)).party[0].name, "Kept Person");
  const imp = await importDetails(s.db, JSON.stringify({ party: [{ name: "Other", role: "r" }] }));
  assert.ok(imp.error, "an import with only a party has nothing to import");
  assert.equal((await loadDetails(s.db)).party[0].name, "Kept Person");
  assert.match(detailsPage({ lists: await loadDetails(s.db), sections: sectionsFor(true) }), /Wedding Party[\s\S]*Kept Person/, "turning the switch on shows the saved party again");
  assert.deepEqual(pagesFor(true).map(p => p.path).filter(p => p === "/wedding-party"), ["/wedding-party"]);
});

test("WS-AD-7: an error names the row as the redrawn form shows it: rows ticked Remove or left empty are not counted", async () => {
  const s = await setup();
  const bad = await s.admin("/api/admin/details/accommodation", { method: "POST", data: { "0_heading": "H", "0_name": "Gone", "0_remove": "1", "1_name": "", "1_heading": "", "2_heading": "No name", "2_name": "" } });
  assert.equal(bad.status, 400);
  const html = await bad.text();
  assert.match(html, /Row 1: “Name” is needed/);
  assert.match(html, /<legend>Row 1<\/legend>/);
  assert.equal([...html.matchAll(/id="accommodation-\d+-name"/g)].length, 1 + 3, "only the typed row comes back, plus the blank rows to add");
});

// ---- Vendors (WS-PG-13; made-up vendors only) ----
const VEN = [{ type: "Florist", name: "Test Blooms", description: "Flowers for **every** table.", instagram: "@test.blooms" }, { type: "Photographer", name: "Sample Studio" }];

test("WS-PG-13/WS-AD-7: vendor rows need a type and name, keep typed order and a stable id, and clean the Instagram name", () => {
  const res = cleanSection("vendors", [{ ...VEN[1], order: 2 }, { ...VEN[0], instagram: "https://www.instagram.com/test.blooms/" }]);
  assert.deepEqual(res.list.map(v => [v.id, v.instagram]), [["sample-studio", ""], ["test-blooms", "test.blooms"]]);
  assert.ok(cleanSection("vendors", [{ type: "Florist", name: "", description: "x" }]).error, "a name is needed");
  assert.ok(cleanSection("vendors", [{ name: "No type" }]).error, "a type is needed");
  assert.deepEqual(cleanSection("vendors", [{ type: "Florist" }]).list, [], "a row with only a type is a row left empty");
  for (const bad of ["not a handle!", "https://example.com/x", "a..b", ".x", "x".repeat(31)]) assert.match(cleanSection("vendors", [{ type: "T", name: "N", instagram: bad }]).error ?? "", /Instagram/, bad);
  const rows = rowsFromForm("vendors", { "0_type": "B", "0_name": "Second", "0_order": "2", "1_type": "A", "1_name": "First", "1_order": "1", "1_id": "keep-me" });
  assert.deepEqual(cleanSection("vendors", rows).list.map(v => v.id), ["keep-me", "second"]);
  assert.equal(cleanSection("vendors", Array.from({ length: 31 }, (_, i) => ({ type: "T", name: `V${i}` }))).error, "At most 30 rows here.");
});

test("WS-PG-13/WS-AD-7: the admin edits vendors with the seven types ready, saves them and imports them", async () => {
  const s = await setup();
  const page = await (await s.admin("/api/admin/details")).text();
  assert.match(page, /<h2 id="d-vendors">Vendors<\/h2>/);
  for (const t of ["Accommodation Villa", "Wedding Villa", "Wedding Planner", "Photographer", "Hair and Makeup", "Florist", "Catering"]) assert.match(page, new RegExp(`name="\\d+_type" type="text" maxlength="80" list="vendor-types" value="${t}"`), t);
  const save = await s.admin("/api/admin/details/vendors", { method: "POST", data: { "0_type": "Florist", "0_name": "Test Blooms", "0_instagram": "test.blooms", "1_type": "Catering" } });
  assert.equal(save.status, 303);
  const saved = (await loadDetails(s.db)).vendors;
  assert.deepEqual(saved.map(v => [v.type, v.name, v.instagram, v.id]), [["Florist", "Test Blooms", "test.blooms", "test-blooms"]], "the type-only row is skipped");
  assert.equal((await s.admin("/api/admin/details/vendors", { method: "POST", data: { "0_type": "Florist", "0_name": "X", "0_instagram": "no good!" } })).status, 400);
  assert.equal((await loadDetails(s.db)).vendors.length, 1, "a refused save changes nothing");
  assert.equal((await s.admin("/api/admin/details/import", { method: "POST", data: { json: JSON.stringify({ vendors: VEN }) } })).status, 303);
  assert.deepEqual((await loadDetails(s.db)).vendors.map(v => v.name), ["Test Blooms", "Sample Studio"]);
});

test("WS-PG-13: /vendors shows each vendor with type, name, description, Instagram link and photo; empty shows a soon line; text is escaped", async () => {
  const s = await setup();
  const empty = await (await s.guest("/vendors")).text();
  assert.match(empty, /will be listed here soon/);
  await saveSection(s.db, "vendors", cleanSection("vendors", [...VEN, { type: "Florist", name: "<script>x</script>" }]).list);
  await s.db.prepare("INSERT INTO photos (id, name, type, bytes, slot, position, alt, created_at) VALUES ('p1', ?, 'image/jpeg', 1, 'vendor:test-blooms', 0, 'Bouquets on a table', 1)").bind("a".repeat(32) + ".jpg").run();
  const res = await s.guest("/vendors"), html = await res.text();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  assert.match(html, /<p class="vendor-type">Florist<\/p>\s*<h2 class="vendor-name">Test Blooms<\/h2>/);
  assert.match(html, /Flowers for <strong>every<\/strong> table/);
  assert.match(html, /href="https:\/\/www\.instagram\.com\/test\.blooms\/" target="_blank" rel="noopener">Instagram @test\.blooms/);
  assert.match(html, /<img class="vendor-photo" src="\/api\/photos\/a{32}\.jpg" alt="Bouquets on a table">/);
  assert.equal(html.match(/<img/g).length, 1, "only the vendor with a photo has one");
  assert.ok(html.indexOf("Test Blooms") < html.indexOf("Sample Studio"));
  assert.doesNotMatch(html, /<script>x/);
  assert.equal(isDetailsPath("/vendors"), true);
});

test("WS-PG-13: /api/site-settings reports whether any vendor is saved, so the menu adds the link only then", async () => {
  const s = await setup();
  assert.equal((await (await s.guest("/api/site-settings")).json()).vendors, false);
  await saveSection(s.db, "vendors", cleanSection("vendors", VEN).list);
  assert.equal((await (await s.guest("/api/site-settings")).json()).vendors, true);
});

test("WS-PH-7, WS-PG-13: a vendor keeps its id, so its photo, when the name is edited in the form or in a pasted import", async () => {
  const s = await setup();
  await saveSection(s.db, "vendors", cleanSection("vendors", [{ type: "Florist", name: "Test Blooms" }, { type: "Photographer", name: "Sample Studio" }]).list);
  const ids = () => loadDetails(s.db).then(d => d.vendors.map(v => [v.name, v.id]));
  // The admin form carries each vendor's id in a hidden box.
  const page = await (await s.admin("/api/admin/details")).text();
  assert.match(page, /name="0_id" value="test-blooms"/);
  await s.admin("/api/admin/details/vendors", { method: "POST", data: { "0_id": "test-blooms", "0_type": "Florist", "0_name": "Renamed Blooms", "1_id": "sample-studio", "1_type": "Photographer", "1_name": "Sample Studio" } });
  assert.deepEqual(await ids(), [["Renamed Blooms", "test-blooms"], ["Sample Studio", "sample-studio"]]);
  // A pasted import has no ids: a new name for a type that has one saved takes its id; the same name keeps it; a new type gets a new one.
  const imp = await importDetails(s.db, JSON.stringify({ vendors: [{ type: "Florist", name: "Blooms Again" }, { type: "Photographer", name: "Sample Studio" }, { type: "Catering", name: "New Kitchen" }] }));
  assert.equal(imp.ok, true);
  assert.deepEqual(await ids(), [["Blooms Again", "test-blooms"], ["Sample Studio", "sample-studio"], ["New Kitchen", "new-kitchen"]]);
  // An id given in the import is kept as typed.
  await importDetails(s.db, JSON.stringify({ vendors: [{ id: "sample-studio", type: "Photographer", name: "Other Name" }] }));
  assert.deepEqual(await ids(), [["Other Name", "sample-studio"]]);
});
