// Tests for the site details edited in the admin page: WS-AD-7, WS-PG-3 to WS-PG-5, WS-PG-9, WS-RS-2 (made-up data only).
import test from "node:test";
import assert from "node:assert/strict";
import { handleSite } from "../site/worker/index.mjs";
import { cleanSection, rowsFromForm, toDays, importDetails, loadDetails, saveSection, isDetailsPath, detailsResponse, sectionsFor, SECTIONS } from "../site/worker/details.mjs";
import { detailsPage } from "../site/worker/details-views.mjs";
// The edit forms are one section per screen (a gallery of sections opens first): these join every section's screen so a test can look at them together.
const KEYS = ["story", "events", "accommodation", "party", "vendors", "attire", "things", "faqs"];
const editPage = async (s, only = KEYS) => (await Promise.all(only.map(async k => (await s.admin(`/api/admin/details?section=${k}`)).text()))).join("\n");
const editHtml = async (s, sections) => { const lists = await loadDetails(s.db); return sections.map(k => detailsPage({ lists, sections, section: k })).join("\n"); };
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
    [{ ...EV, endTime: "16:00" }, /end time must be after/], [{ ...EV, name: "x".repeat(121) }, /too long/],
    [{ ...EV, venue: "a\u0000b" }, /aren’t allowed/], [{ ...EV, venue: "two\nlines" }, /aren’t allowed/]])
    assert.match(cleanSection("events", [bad]).error, what);
  assert.match(cleanSection("accommodation", [{ heading: "H", name: "N", url: "http://insecure.example.com" }]).error, /https/);
  assert.match(cleanSection("events", [{ ...EV, icon: "bogus" }]).error, /“Icon \(optional\)” must be/);
  assert.equal(cleanSection("events", [{ ...EV, icon: "pizza" }]).list[0].icon, "pizza");
  assert.equal(cleanSection("events", [{ ...EV, icon: "none" }]).list[0].icon, "none");
  assert.equal(cleanSection("events", [EV]).list[0].icon, "", "empty means automatic");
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
  const page = await editPage(s);
  for (const t of ["Schedule", "Guest Accommodation", "Mass update"]) assert.match(page, new RegExp(t));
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
  assert.match((await importDetails(db, JSON.stringify({ ...good, party: [{ name: "A" }] }), sectionsFor(true))).error, /Wedding Party/);
  assert.deepEqual(Object.values(await loadDetails(db)).flat(), []);
  assert.ok((await importDetails(db, JSON.stringify(good), sectionsFor(true))).ok);
  const saved = await loadDetails(db);
  assert.equal(saved.events[0].id, "2030-06-01-welcome-drinks");
  assert.equal(saved.party[0].role, "Bride");
  assert.ok((await importDetails(db, "{}")).error);
});

test("WS-PG-3/4/5, WS-GT-1: the pages come from the saved details, only after the passcode, with the security headers", async () => {
  const s = await setup();
  for (const p of ["/schedule", "/accommodation", "/wedding-party", "/calendar/x.ics"]) assert.equal((await s.call(p)).status, 303, p);
  assert.equal(SHOW_WEDDING_PARTY, false);
  const empty = await (await s.guest("/schedule")).text();
  assert.match(empty, /posted here soon/);
  await importDetails(s.db, JSON.stringify({ events: [EV], accommodation: [{ heading: "Villa Rental", name: "The Test Villa", address: "1 Sample Road" }], party: [{ name: "Alex <i>E</i>", role: "Bride" }] }), sectionsFor(true));
  const res = await s.guest("/schedule");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-security-policy"), /default-src 'self'/);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  const html = await res.text();
  assert.match(html, /noindex/);
  assert.match(html, /<h2 class="day-title">Saturday, June 1, 2030<\/h2>/);
  assert.match(html, /<p class="time">5:00 pm<\/p>/);
  assert.doesNotMatch(html, /Add to calendar|\/calendar\//);
  assert.match(html, /<h3><svg class="event-icon"[\s\S]*?<\/svg>Welcome Drinks<\/h3>/, "a drinks event is given the cocktail icon from its name");
  assert.match(html, /aria-current="page">Schedule/);
  assert.match(await (await s.guest("/accommodation")).text(), /The Test Villa/);
  assert.equal(isDetailsPath("/wedding-party"), false, "the switch is off: the Wedding Party address is not served by the Worker (WS-PG-12)");
  assert.equal((await s.guest("/wedding-party")).status, 200, "it goes on to the static files, which have no such page");
  assert.match(await (await detailsResponse(s.db, "/wedding-party", "GET", true)).text(), /Alex &lt;i&gt;E&lt;\/i&gt;/, "with the switch on it is served from the saved party");
  assert.equal((await s.call("/schedule", { method: "POST", data: {}, headers: { cookie: "x" } })).status, 401);
  assert.ok(isDetailsPath("/schedule") && !isDetailsPath("/rsvp") && !isDetailsPath("/calendar/x.ics"));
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

test("WS-PG-3: an event that still carries a map link is accepted and the link is dropped", () => {
  const r = cleanSection("events", [{ ...EV, mapUrl: "https://maps.example.com/x" }]);
  assert.equal(r.list.length, 1);
  assert.equal("mapUrl" in r.list[0], false);
});

test("WS-AD-7: a full schedule (60 long events) and a large import are accepted, not cut off by the form size limit", async () => {
  const s = await setup();
  const long = "x".repeat(120);
  const data = {};
  for (let n = 0; n < 60; n++) Object.assign(data, { [`${n}_name`]: `Event ${n} ${long}`.slice(0, 120), [`${n}_date`]: "2030-06-01", [`${n}_time`]: `${String(n % 24).padStart(2, "0")}:00`,
    [`${n}_venue`]: long, [`${n}_address`]: "a".repeat(250), [`${n}_attire`]: "b".repeat(300), [`${n}_notes`]: "c".repeat(1000) });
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
  assert.doesNotMatch((await editHtml(s, on)), /name="0_id"/);
  await importDetails(s.db, JSON.stringify({ party: first }), on);
  assert.match((await editHtml(s, on)), /name="0_id" value="zoe-example"/);
});

test("WS-PG-12: with the switch off the party editor is hidden, its save and import are ignored, and the saved party is kept", async () => {
  assert.equal(SHOW_WEDDING_PARTY, false);
  assert.deepEqual(SECTIONS, ["events", "accommodation", "vendors", "story", "faqs", "attire", "things"]);
  const s = await setup();
  await saveSection(s.db, "party", cleanSection("party", [{ name: "Kept Person", role: "Guest" }]).list);
  const html = await editPage(s);
  assert.doesNotMatch(html, /Wedding Party|admin\/details\/party|Kept Person/);
  const save = await s.admin("/api/admin/details/party", { method: "POST", data: { "0_name": "Changed", "0_role": "r" } });
  assert.notEqual(save.status, 303, "the party form is not saved");
  assert.equal((await loadDetails(s.db)).party[0].name, "Kept Person");
  const imp = await importDetails(s.db, JSON.stringify({ party: [{ name: "Other", role: "r" }] }));
  assert.ok(imp.error, "an import with only a party has nothing to import");
  assert.equal((await loadDetails(s.db)).party[0].name, "Kept Person");
  assert.match((await editHtml(s, sectionsFor(true))), /Wedding Party[\s\S]*Kept Person/, "turning the switch on shows the saved party again");
  assert.deepEqual(pagesFor(true).map(p => p.path).filter(p => p === "/wedding-party"), ["/wedding-party"]);
});

test("WS-AD-7: an error names the row as the redrawn form shows it: rows ticked Remove or left empty are not counted", async () => {
  const s = await setup();
  const bad = await s.admin("/api/admin/details/accommodation", { method: "POST", data: { "0_heading": "H", "0_name": "Gone", "0_remove": "1", "1_name": "", "1_heading": "", "2_heading": "No name", "2_name": "" } });
  assert.equal(bad.status, 400);
  const html = await bad.text();
  assert.match(html, /Row 1: “Name” is needed/);
  assert.match(html, /<legend>Row 1<\/legend>/);
  assert.equal([...html.matchAll(/id="accommodation-\d+-name"/g)].length, 1, "only the typed row comes back");
});

const TEXT = {
  story: [{ subtitle: "How we met", story: "First **paragraph** <script>x</script>.\n\nSecond paragraph." }],
  faqs: [{ id: "dress-code", question: "What to wear?", answer: "See the [Attire page](/attire).\n\n{{dress}}\n\nHave fun!" }, { question: "When is the deadline?", answer: "By {{deadline}}." }, { question: "Empty one", answer: "" }],
  attire: [{ event: "Dinner", date: "June 1", look: "Cocktail", ladies: "A dress", gentlemen: "A jacket" }, { event: "Pool", look: "Casual", line: "Swimwear" }],
  things: [{ name: "Testville", region: "Nowhere", blurb: "Wedding town", attractions: "The Wall", url: "https://tourism.example.com/t" }, { name: "Sample", region: "Elsewhere", blurb: "", attractions: "" }],
};

test("WS-AD-8: the Love Story, FAQs, Wedding Attire and Things To Do are saved in the admin page and served by the Worker, with 'coming soon' before that", async () => {
  const s = await setup();
  for (const [p, soon] of [["/attire", /posted here soon/], ["/things-to-do", /posted here soon/], ["/faqs", /posted here soon/]]) assert.match(await (await s.guest(p)).text(), soon, p);
  assert.doesNotMatch(await (await s.guest("/")).text(), /Love Story/);
  assert.ok((await importDetails(s.db, JSON.stringify(TEXT))).ok);
  const home = await (await s.guest("/")).text();
  assert.match(home, /<h2 class="section-title">Love Story<\/h2>\s*<p class="subtitle">How we met<\/p>/);
  assert.match(home, /First <strong>paragraph<\/strong> &lt;script&gt;x&lt;\/script&gt;\./);
  assert.equal([...home.matchAll(/<section class="story">[\s\S]*?<\/section>/g)][0][0].match(/<p>/g).length, 2);
  assert.match(home, /src="\/countdown\.js"/);
  const faqs = await (await s.guest("/faqs")).text();
  assert.deepEqual([...faqs.matchAll(/<details id="([^"]+)">/g)].map(m => m[1]), ["dress-code", "when-is-the-deadline", "empty-one"]);
  assert.match(faqs, /id="dress-code"[\s\S]*<a href="\/attire">Attire page<\/a>[\s\S]*<strong>June 1 \| Dinner — Cocktail<\/strong><br>Ladies: A dress<br>Gentlemen: A jacket[\s\S]*Swimwear[\s\S]*Have fun!/);
  assert.match(faqs, /id="faq-deadline"/);
  assert.match(faqs, /id="empty-one"[\s\S]*Answer coming soon/);
  assert.match(faqs, /src="\/faqs\.js"/);
  const attire = await (await s.guest("/attire")).text();
  assert.match(attire, /Dinner[\s\S]*Cocktail[\s\S]*Ladies:<\/strong> A dress[\s\S]*Pool[\s\S]*<p>Swimwear<\/p>/);
  const things = await (await s.guest("/things-to-do")).text();
  assert.deepEqual([...things.matchAll(/<li><h2>([^<]+)<\/h2>/g)].map(m => m[1]), ["Testville", "Sample"]);
  assert.equal([...things.matchAll(/>View<\/a>/g)].length, 1);
  for (const p of ["/", "/faqs", "/attire", "/things-to-do", "/schedule", "/accommodation"]) {
    const r = await s.call(p);
    assert.equal(r.status, p === "/" ? 200 : 303, `${p} needs the passcode`); // "/" shows the passcode page itself (WS-INV-8)
    const ok = await s.guest(p);
    assert.match(ok.headers.get("content-security-policy"), /default-src 'self'/, p);
    assert.match(await ok.text(), /noindex/, p);
  }
});

test("WS-AD-8: the admin edits each text section; a FAQ keeps its address when its question is edited; bad rows are refused with the typed text kept", async () => {
  const s = await setup();
  await importDetails(s.db, JSON.stringify({ faqs: TEXT.faqs, story: TEXT.story }));
  const page = await editPage(s);
  for (const t of ["Home: Love Story", "Wedding Attire", "Things To Do", "FAQs"]) assert.match(page, new RegExp(t));
  assert.match(page, /name="0_id" value="dress-code"/);
  assert.equal([...page.matchAll(/id="story-\d+-story"/g)].length, 1, "the Love Story is one fixed entry, with no blank rows");
  const ok = await s.admin("/api/admin/details/faqs", { method: "POST", data: { "0_id": "dress-code", "0_question": "What should I wear?", "0_answer": "Dress up.", "1_question": "New one", "1_answer": "Yes." } });
  assert.equal(ok.status, 303);
  assert.deepEqual((await loadDetails(s.db)).faqs.map(f => f.id), ["dress-code", "new-one"]);
  const bad = await s.admin("/api/admin/details/things", { method: "POST", data: { "0_name": "A", "0_region": "B", "0_url": "http://insecure.example.com" } });
  assert.equal(bad.status, 400);
  assert.match(await bad.text(), /must be a link starting with https:\/\//);
  const things = await s.admin("/api/admin/details/things", { method: "POST", data: { "0_name": "Lucca", "0_region": "Tuscany", "0_blurb": "The wedding town" } });
  assert.equal(things.status, 303, "a city needs only a name; an old region is accepted and ignored");
  assert.ok(!("region" in (await loadDetails(s.db)).things[0]) && !/name="0_region"/.test(await editPage(s)), "no region is kept or asked for");
  assert.equal((await s.admin("/api/admin/details/attire", { method: "POST", data: { "0_event": "Only an event" } })).status, 303, "the look is optional");
  assert.equal((await s.admin("/api/admin/details/attire", { method: "POST", data: { "0_look": "No event" } })).status, 400, "the event is needed");
  const story = await s.admin("/api/admin/details/story", { method: "POST", data: { "0_subtitle": "", "0_story": "x".repeat(8001) } });
  assert.equal(story.status, 400);
  assert.match(await story.text(), /too long/);
});

test("WS-AD-8: the repository no longer holds the Love Story, FAQ, attire or Things To Do text", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const dir = new URL("../site/content/", import.meta.url);
  assert.deepEqual(readdirSync(dir).sort(), ["index.mjs", "site.mjs"]);
  assert.doesNotMatch(readFileSync(new URL("site.mjs", dir), "utf8"), /loveStory|paragraphs/);
});

test("WS-AD-7: there are no blank rows; Add row shows one more, keeps what was typed, saves nothing, and an empty added row never blocks saving", async () => {
  const s = await setup();
  const blanks = html => [...html.matchAll(/id="accommodation-\d+-name" name="\d+_name" type="text" maxlength="\d+" value=""/g)].length;
  const page = await editPage(s);
  assert.equal(blanks(page), 0, "no blank rows to start with");
  assert.match(page, /name="add" value="1"[^>]*>Add row/);
  assert.doesNotMatch(page.slice(page.indexOf('id="d-story"'), page.indexOf('id="d-events"')), /Add row/, "the Love Story is one fixed entry");
  const typed = { "0_heading": "House", "0_name": "Alex Villa", extra: "0" };
  const one = await (await s.admin("/api/admin/details/accommodation", { method: "POST", data: { ...typed, add: "1" } })).text();
  assert.equal(blanks(one), 1);
  assert.match(one, /value="Alex Villa"/);
  assert.match(one, /name="extra" value="1"/);
  assert.deepEqual((await loadDetails(s.db)).accommodation, [], "Add row saves nothing");
  const two = await (await s.admin("/api/admin/details/accommodation", { method: "POST", data: { ...typed, "1_heading": "", "1_name": "", extra: "1", add: "1" } })).text();
  assert.equal(blanks(two), 2);
  const saved = await s.admin("/api/admin/details/accommodation", { method: "POST", data: { ...typed, "1_heading": "", "1_name": "", "2_heading": "", "2_name": "", extra: "2" } });
  assert.equal(saved.status, 303, "added rows left empty are skipped");
  assert.deepEqual((await loadDetails(s.db)).accommodation.map(p => p.name), ["Alex Villa"]);
  const full = {};
  for (let n = 0; n < 10; n++) Object.assign(full, { [`${n}_heading`]: `H${n}`, [`${n}_name`]: `V${n}` });
  const atLimit = await (await s.admin("/api/admin/details/accommodation", { method: "POST", data: { ...full, extra: "0", add: "1" } })).text();
  assert.doesNotMatch(atLimit.slice(atLimit.indexOf('id="d-accommodation"'), atLimit.indexOf('id="d-vendors"')), /Add row/, "no Add row at the limit");
});

// ---- Mass update (WS-AD-9) ----
import { buildPrompt, parsePayload, extractJson, diffSections, samplePayload } from "../site/worker/mass-update.mjs";

test("WS-AD-9: the prompt holds the saved details as the sample, the format rules and limits, and asks for JSON only", async () => {
  const db = makeDb();
  await importDetails(db, JSON.stringify({ ...TEXT, events: [EV], party: [{ name: "Alex", role: "Bride" }] }), sectionsFor(true));
  const details = await loadDetails(db);
  const prompt = buildPrompt(details, sectionsFor(true));
  assert.doesNotMatch(buildPrompt(details), /Wedding Party/, "the Wedding Party is left out while its switch is off");
  assert.ok(!("party" in samplePayload(details)));
  assert.match(prompt, /Reply with ONLY the updated JSON/);
  assert.match(prompt, /A list you leave out stays exactly as it is/);
  assert.match(prompt, /REPLACES the saved one completely/);
  for (const t of ["Home: Love Story", "Schedule", "Guest Accommodation", "Wedding Party", "Wedding Attire", "Things To Do", "FAQs"]) assert.match(prompt, new RegExp(t));
  assert.match(prompt, /at most 60 rows/); assert.match(prompt, /"answer": Answer[^\n]*at most 4000 characters/);
  const json = JSON.parse(prompt.slice(prompt.indexOf("{\n  \"story\"")));
  assert.deepEqual(json, samplePayload(details, sectionsFor(true)));
  assert.equal(json.faqs[0].id, "dress-code");
  assert.equal(json.events[0].name, "Welcome Drinks");
  assert.equal(json.events[0].icon, "", "the icon is in the sample, empty meaning automatic");
  assert.match(prompt, /"icon": Icon; at most 20 characters; empty \(automatic[^\n]*"none"[^\n]*exactly one of: calendar, plate, key, pizza, cooking, pool, dinner, rings, coffee, cocktail, music, cake, camera, bus, plane, sun, heart/);
  assert.ok(!("id" in json.events[0]), "event ids are made again from the date and name");
  assert.doesNotMatch(prompt, /passcode_hash|rsvp_deadline|dietary|contact_lines/);
});

test("WS-AD-9: a reply in a code block, or with a little text around it, is accepted; lists it leaves out are untouched", () => {
  const payload = { party: [{ name: "A", role: "r" }] };
  for (const text of [JSON.stringify(payload), "```json\n" + JSON.stringify(payload, null, 2) + "\n```", "Here you go:\n```\n" + JSON.stringify(payload) + "\n```\nHope that helps!", "Sure! " + JSON.stringify(payload) + " Done."]) {
    const res = parsePayload(text, sectionsFor(true));
    assert.deepEqual(Object.keys(res.sections), ["party"], text);
    assert.equal(res.sections.party[0].id, "a");
  }
  assert.match(parsePayload("x".repeat(100001)).error, /too long/, "a reply over 100,000 characters is refused");
  assert.equal(extractJson("  {\"a\":1} "), '{"a":1}');
  for (const [text, re] of [["nope", /valid JSON/], ["[]", /Expected an object/], ['{"nothing": []}', /Unknown section/], ["{}", /Nothing to update/], ['{"events":[{"name":"x"}]}', /Schedule: Row 1/]])
    assert.match(parsePayload(text, sectionsFor(true)).error, re, text);
  assert.match(parsePayload(JSON.stringify({ party: [] })).error, /Unknown section: party/, "party is refused while its switch is off");
});

test("WS-AD-9: the preview lists what is added, changed and removed per section before anything is saved; the confirm step saves it", async () => {
  const s = await setup();
  await importDetails(s.db, JSON.stringify({ ...TEXT, events: [EV, { ...EV, name: "Dinner", time: "20:00" }], accommodation: [{ heading: "HA", name: "A" }, { heading: "HB", name: "B" }] }));
  const before = await loadDetails(s.db);
  const reply = "```json\n" + JSON.stringify({ events: [{ ...EV, venue: "New Hall" }, { ...EV, name: "Brunch", date: "2030-06-02", time: "09:00" }], accommodation: [{ heading: "HA", name: "A" }],
    faqs: before.faqs.map(f => ({ ...f })), things: [] }) + "\n```";
  const res = await s.admin("/api/admin/details/import/preview", { method: "POST", data: { json: reply } });
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /Nothing is saved yet/);
  assert.match(html, /<h2>Schedule<\/h2>[\s\S]*Added: Brunch \(2030-06-02 09:00\)[\s\S]*Changed: Welcome Drinks \(2030-06-01 17:00\)[\s\S]*Removed: Dinner \(2030-06-01 20:00\)/);
  assert.match(html, /<h2>Guest Accommodation<\/h2>[\s\S]*Removed: HB[\s\S]*1 row unchanged/);
  assert.match(html, /<h2>FAQs<\/h2>\s*<p class="hint">No change \(3 rows\)/);
  assert.match(html, /<h2>Things To Do<\/h2>[\s\S]*Removed: Testville; Sample/);
  assert.doesNotMatch(html, /<h2>(Wedding Attire|Home: Love Story)<\/h2>/, "sections the reply leaves out are not listed");
  assert.deepEqual(await loadDetails(s.db), before, "the preview saves nothing");
  const json = html.match(/name="json" value="([^"]*)"/)[1].replace(/&(quot|#39|lt|gt|amp);/g, (_, e) => ({ quot: '"', "#39": "'", lt: "<", gt: ">", amp: "&" })[e]);
  assert.equal((await s.admin("/api/admin/details/import", { method: "POST", data: { json } })).status, 303);
  const after = await loadDetails(s.db);
  assert.deepEqual(after.accommodation.map(p => p.name), ["A"]);
  assert.deepEqual(after.things, []);
  assert.deepEqual(after.attire, before.attire, "a list the reply left out is unchanged");
  assert.equal(after.events.length, 2);
  const bad = await s.admin("/api/admin/details/import/preview", { method: "POST", data: { json: '{"accommodation":[{"name":"x"}]}' } });
  assert.equal(bad.status, 400);
  assert.match(await bad.text(), /Guest Accommodation: Row 1/);
  const same = await (await s.admin("/api/admin/details/import/preview", { method: "POST", data: { json: JSON.stringify({ accommodation: after.accommodation }) } })).text();
  assert.match(same, /The reply changes nothing/);
  assert.doesNotMatch(same, /Save these changes/);
});

test("WS-AD-9: the prompt page needs the Access sign-in, shows the prompt in a box with a Copy button the script reveals, and carries no guest data", async () => {
  const s = await setup();
  assert.equal((await s.call("/api/admin/details/prompt")).status, 401);
  assert.equal((await s.call("/api/admin/details/import/preview", { method: "POST", data: { json: "{}" } })).status, 401);
  await s.admin("/api/admin/settings", { method: "POST", data: { deadline: "2030-01-01", contact: "Sam Example 555-0123" } });
  const res = await s.admin("/api/admin/details/prompt");
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.doesNotMatch(html, /555-0123|Sam Example|2030-01-01/, "contact lines and the deadline are not in the prompt");
  assert.doesNotMatch(html, /[0-9a-f]{40,}/, "no passcode hash");
  assert.match(html, /<textarea id="prompt-text" rows="24" readonly>[\s\S]*Reply with ONLY the updated JSON/);
  assert.match(html, /<button class="button" type="button" data-copy="prompt-text" hidden>/);
  assert.match(html, /no guest list, RSVPs, contact lines or passcode/);
  const js = await (await s.admin("/api/admin/admin.js")).text();
  assert.match(js, /data-copy/); assert.match(js, /clipboard/);
  assert.doesNotMatch(js, /eval\(|innerHTML/);
});

test("WS-AD-8: the FAQ answer box is labelled just \"Answer\"; the formatting help is given once, closed, in plain words; a placeholder is explained under its box; guests see real bold, links and values", async () => {
  const s = await setup();
  await importDetails(s.db, JSON.stringify({ faqs: [
    { question: "Q1", answer: "**Bring** a jacket, see [the schedule](/schedule).\n\n{{contact}}" },
    { question: "Q2", answer: "RSVP by {{deadline}}." }] }));
  const html = await editPage(s);
  const faqs = html.slice(html.indexOf('id="d-faqs"'), html.indexOf("</section>", html.indexOf('id="d-faqs"')));
  assert.equal((faqs.match(/<label for="faqs-\d+-answer">Answer<\/label>/g) || []).length, 2, "each answer box is labelled just Answer");
  assert.equal((html.match(/<summary>Formatting tips<\/summary>/g) || []).length, 2, "once for the Love Story and once for the FAQs");
  assert.doesNotMatch(html, /<details[^>]* open/, "the tips are closed");
  assert.match(faqs, /\*\*Bring a jacket\*\*/, "the tips give an example");
  assert.match(faqs, /\{\{contact\}\} shows your contact details from Settings\./);
  assert.match(faqs, /\{\{deadline\}\} shows the RSVP date from Settings\./);
  assert.doesNotMatch(html.replace(/<details[\s\S]*?<\/details>/g, ""), /<label[^>]*>[^<]*(\*\*|\{\{|\]\()/, "no label holds formatting symbols");
  assert.match(faqs, /rows="10"/, "the answer box is tall enough to read");
  const page = await (await detailsResponse(s.db, "/faqs", "GET")).text();
  assert.match(page, /<strong>Bring<\/strong> a jacket, see <a href="\/schedule">the schedule<\/a>/);
  assert.match(page, /id="faq-contact"/); assert.match(page, /id="faq-deadline"/);
  assert.doesNotMatch(page, /\*\*|\{\{|\]\(\//, "no raw symbols on the public page");
});

test("WS-AD-9: a reply near the limit reaches the checks through the route, and one over it gets the plain message, not a bare bad request", async () => {
  const s = await setup();
  const near = await s.admin("/api/admin/details/import/preview", { method: "POST", data: { json: `{"nothing":"${"a".repeat(99000)}"}` } });
  assert.equal(near.status, 400);
  assert.match(await near.text(), /Unknown section/, "99,000 characters get through the body cap to the real check");
  const over = await s.admin("/api/admin/details/import/preview", { method: "POST", data: { json: "x".repeat(100001) } });
  assert.equal(over.status, 400);
  assert.match(await over.text(), /too long/);
});

// ---- Vendors (WS-PG-15; made-up vendors only) ----
const VEN = [{ type: "Florist", name: "Test Blooms", description: "Flowers for **every** table.", instagram: "@test.blooms" }, { type: "Photographer", name: "Sample Studio" }];

test("WS-PG-15/WS-AD-7: vendor rows need a type and name, keep typed order and a stable id, and clean the Instagram name", () => {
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

test("WS-PG-15/WS-AD-7: the admin edits vendors with the seven types ready, saves them and imports them", async () => {
  const s = await setup();
  const page = await editPage(s);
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

test("WS-PG-15: /vendors shows each vendor with type, name, description, Instagram link and photo; empty shows a soon line; text is escaped", async () => {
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
  assert.match(html, /<img class="vendor-photo fx-50 fy-50" src="\/api\/photos\/a{32}\.jpg" alt="Bouquets on a table" loading="lazy">/);
  assert.equal(html.match(/<img/g).length, 1, "only the vendor with a photo has one");
  assert.doesNotMatch(html, /photo-slot/, "a vendor without a photo shows nothing, no blank gap");
  assert.ok(html.indexOf("Test Blooms") < html.indexOf("Sample Studio"));
  assert.doesNotMatch(html, /<script>x/);
  assert.equal(isDetailsPath("/vendors"), true);
});

test("WS-PG-15: /api/site-settings reports whether any vendor is saved, so the menu adds the link only then", async () => {
  const s = await setup();
  assert.equal((await (await s.guest("/api/site-settings")).json()).vendors, false);
  await saveSection(s.db, "vendors", cleanSection("vendors", VEN).list);
  assert.equal((await (await s.guest("/api/site-settings")).json()).vendors, true);
});

test("WS-PH-7, WS-PG-15: a vendor keeps its id, so its photo, when the name is edited in the form or in a pasted import", async () => {
  const s = await setup();
  await saveSection(s.db, "vendors", cleanSection("vendors", [{ type: "Florist", name: "Test Blooms" }, { type: "Photographer", name: "Sample Studio" }]).list);
  const ids = () => loadDetails(s.db).then(d => d.vendors.map(v => [v.name, v.id]));
  // The admin form carries each vendor's id in a hidden box.
  const page = await editPage(s);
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

test("WS-AD-9, WS-PG-15: the mass-update prompt lists vendors with their fields and saved rows", async () => {
  const { buildPrompt } = await import("../site/worker/mass-update.mjs");
  const s = await setup();
  await saveSection(s.db, "vendors", cleanSection("vendors", VEN).list);
  const prompt = buildPrompt(await loadDetails(s.db));
  assert.match(prompt, /"vendors" \(Vendors\): a list of at most 30 rows/);
  assert.match(prompt, /"instagram": Instagram/);
  assert.match(prompt, /"name": "Test Blooms"/);
  assert.match(prompt, /"id": "test-blooms"/);
});

test("WS-AD-7: Site details opens to a gallery of sections; a section shows its items folded; Save returns to the same section with the item open", async () => {
  const s = await setup();
  await saveSection(s.db, "vendors", [{ type: "Florist", name: "Test Blooms", id: "test-blooms" }, { type: "Photographer", name: "Test Lens", id: "test-lens" }]);
  await saveSection(s.db, "faqs", [{ question: "Where?", answer: "Here.", id: "where" }]);
  const gallery = await (await s.admin("/api/admin/details")).text();
  assert.match(gallery, /<a class="card" href="\/api\/admin\/details\?section=vendors"><span class="card-title">Vendors<\/span><span class="card-meta">2 vendors<\/span>/);
  assert.match(gallery, /1 question<\//); assert.match(gallery, /Nothing yet/);
  assert.match(gallery, /href="\/api\/admin\/details\?section=mass"/, "Mass update stays one tap away");
  assert.doesNotMatch(gallery, /<form|<textarea|name="0_name"/, "the gallery holds no forms");
  assert.equal((await s.admin("/api/admin/details?section=nonsense")).status, 200);
  assert.doesNotMatch(await (await s.admin("/api/admin/details?section=nonsense")).text(), /<form/, "an unknown section shows the gallery");

  const sec = await (await s.admin("/api/admin/details?section=vendors")).text();
  assert.match(sec, /href="\/api\/admin\/photos\?page=vendors"/, "a link across to the photos"); assert.match(sec, /href="\/api\/admin\/details">← All site details/);
  assert.match(sec, /<summary><span class="item-line">Florist · Test Blooms<\/span>/);
  assert.doesNotMatch(sec, /<details class="item"[^>]* open/, "every item is folded");
  assert.doesNotMatch(sec, /id="d-events"/, "only this section");

  const saved = await s.admin("/api/admin/details/vendors", { method: "POST", data: { "0_type": "Florist", "0_name": "Test Blooms", "0_id": "test-blooms", "1_type": "Photographer", "1_name": "Test Lens", "1_id": "test-lens", focus: "1" } });
  assert.equal(saved.status, 303); assert.equal(saved.headers.get("location"), "/api/admin/details?section=vendors&done=details&item=1#item-vendors-1");
  const back = await (await s.admin("/api/admin/details?section=vendors&done=details&item=1")).text();
  assert.match(back, /<details class="item" id="item-vendors-1" open>[\s\S]*<p class="notice" role="status">Saved\.<\/p>/, "the notice is inside the open item");
  assert.doesNotMatch(back, /<details class="item" id="item-vendors-0" open/);
  const whole = await s.admin("/api/admin/details/vendors", { method: "POST", data: { "0_type": "Florist", "0_name": "Test Blooms", "0_id": "test-blooms" } });
  assert.equal(whole.headers.get("location"), "/api/admin/details?section=vendors&done=details#d-vendors", "the section Save opens no item");

  // A refused save opens the row it names, and Add row opens the new row.
  const bad = await s.admin("/api/admin/details/faqs", { method: "POST", data: { "0_question": "A", "0_answer": "x", "1_question": "B".repeat(300), "1_answer": "y" } });
  assert.equal(bad.status, 400);
  const html = await bad.text();
  assert.match(html, /role="alert">Row 2:/); assert.match(html, /id="item-faqs-1" open/); assert.doesNotMatch(html, /id="item-faqs-0" open/);
  const add = await (await s.admin("/api/admin/details/faqs", { method: "POST", data: { "0_question": "A", "0_answer": "x", add: "1" } })).text();
  assert.match(add, /id="item-faqs-1" open/);

  const mass = await (await s.admin("/api/admin/details?section=mass")).text();
  assert.match(mass, /id="import-text"/); assert.doesNotMatch(mass, /name="0_/);
  const err = await s.admin("/api/admin/details/import/preview", { method: "POST", data: { json: "not json" } });
  assert.equal(err.status, 400); assert.match(await err.text(), /id="import-text"[^>]*>not json/, "a refused paste stays in the Mass update box");
});
