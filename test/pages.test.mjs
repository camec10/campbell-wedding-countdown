// Tests for the content pages: WS-PG-2 to WS-PG-9 and the FAQ settings service (made-up content only).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "../site/build.mjs";
import { eventIcs } from "../site/ics.mjs";
import * as view from "../site/render.mjs";
import { SAMPLE } from "../site/sample/content.mjs";
import { fillPhotos, slotsIn } from "../site/photo-html.mjs";
import { THINGS_TO_DO, FAQS } from "../site/content/index.mjs";
import { handle } from "../site/worker/index.mjs";
import { makeDb } from "./helpers.mjs";

const out = build(mkdtempSync(join(tmpdir(), "pages-")), SAMPLE);
const real = build(mkdtempSync(join(tmpdir(), "real-")));
const read = f => readFileSync(join(out, f), "utf8");

test("WS-PG-2: Home has the names stacked with an ampersand, dates, place, countdown, RSVP button and Love Story", () => {
  const h = read("index.html");
  assert.match(h, /<h1 class="couple"><span>Alex<\/span><span class="amp">&amp;<\/span><span>Sam<\/span><\/h1>/);
  assert.match(h, /<p class="when">June 1–3, 2030<\/p>\s*<p class="where">Testville, Nowhere<\/p>/);
  assert.match(h, /id="countdown" data-date="2030-06-01"/);
  for (const u of ["days", "hours", "minutes", "seconds"]) assert.match(h, new RegExp(`data-unit="${u}"`));
  assert.match(h, /<a class="button" href="\/rsvp">RSVP<\/a>/);
  assert.match(h, /<h2 class="section-title">Love Story<\/h2>\s*<p class="subtitle">How we met<\/p>/);
  assert.match(h, /<strong>bold<\/strong>/);
  assert.match(h, /src="\/countdown\.js"/);
});

test("WS-PG-2: the real countdown is to the calendar date July 14, 2027", () => {
  assert.match(readFileSync(join(real, "index.html"), "utf8"), /data-date="2027-07-14"/);
});

test("WS-PG-2: the countdown uses the visitor's own time zone: calendar days like the widget, hours to local midnight, across DST", async () => {
  const { execFileSync } = await import("node:child_process");
  const js = readFileSync(new URL("../site/src/countdown.js", import.meta.url), "utf8");
  const harness = `
    const js = ${JSON.stringify(js)}; const vm = require("node:vm");
    const show = (nowIso) => {
      const out = {}; const R = Date;
      const el = { getAttribute: () => "2027-07-14", querySelector: (q) => (out[q.match(/"(\\w+)"/)[1]] = {}) };
      class D extends R { constructor(...a) { a.length ? super(...a) : super(nowIso); } }
      vm.runInNewContext(js, { document: { getElementById: () => el }, window: { matchMedia: () => ({ matches: true }) }, Date: D, Math });
      return ["days", "hours", "minutes", "seconds"].map(u => out[u].textContent).join(":");
    };
    console.log(JSON.stringify([
      show("2026-12-22T04:52:00Z"),   // 11:52 pm Dec 21 Eastern
      show("2026-12-22T05:01:00Z"),   // 12:01 am Dec 22 Eastern
      show("2027-03-14T05:59:00Z"),   // 1:59 am EST Mar 14 (spring-forward day is 23 hours long)
      show("2027-07-13T04:00:00Z"),   // 12:00 am EDT Jul 13
      show("2027-07-14T04:00:00Z"),   // 12:00 am EDT Jul 14: the wedding day
      show("2027-07-20T12:00:00Z")]));`;
  const run = (tz) => JSON.parse(execFileSync(process.execPath, ["-e", harness], { env: { ...process.env, TZ: tz } }).toString());
  assert.deepEqual(run("America/New_York"), ["205:0:8:0", "204:23:59:0", "122:22:1:0", "1:24:0:0", "0:0:0:0", "0:0:0:0"]);
  // the same instant, 11:52 pm Dec 21 in New York, is 5:52 pm Dec 22 in Auckland: the day number follows the visitor's own date
  assert.equal(run("Pacific/Auckland")[0], "204:6:8:0");
});

test("WS-PG-2: the countdown script counts down, stops at zero and respects reduced motion", () => {
  const js = readFileSync(new URL("../site/src/countdown.js", import.meta.url), "utf8");
  assert.match(js, /Math\.max\(0,/); assert.match(js, /clearInterval/); assert.match(js, /prefers-reduced-motion/);
});

test("WS-PG-2/WS-LK-6/WS-PH-6: pages carry photo markers, never an image; the Worker fills them", () => {
  const h = read("index.html");
  assert.match(h, /<!--photos:home-->/);
  assert.ok(h.indexOf("<!--photos:home-->") < h.indexOf('class="couple"'));
  assert.match(h, /src="\/carousel\.js"/);
  assert.doesNotMatch(h, /<img/);
  assert.match(view.weddingParty(SAMPLE), /<li><!--photos:party:alex-example-->/);
  assert.match(read("attire/index.html"), /<!--photos:attire:welcome-drinks-->[\s\S]*<!--photos:attire-note-->/);
});

const L = (n, extra = {}) => Array.from({ length: n }, (_, i) => ({ src: `/api/photos/${"abc"[i]}.jpg`, alt: i ? `Photo ${i + 1}` : "Alex and Sam <b>laughing</b>", focus: { x: 50, y: 50 }, ...extra }));
test("WS-PG-2/WS-LK-6: the Home photos: none shows nothing, one a plain picture, several a carousel with only the first loading at once", () => {
  const fill = n => fillPhotos("<!--photos:home-->", { home: L(n) }, ["Alex", "Sam"]);
  assert.equal(fill(0), "");
  assert.match(fill(1), /^<img class="hero-photo fx-50 fy-50" src="\/api\/photos\/a\.jpg" alt="Alex and Sam &lt;b&gt;laughing&lt;\/b&gt;">$/);
  assert.doesNotMatch(fill(1), /class="carousel"/);
  const h = fill(3);
  assert.match(h, /<div class="carousel" role="group" aria-roledescription="carousel" aria-label="Photos of Alex and Sam">/);
  const imgs = [...h.matchAll(/<li class="slide"[^>]*><img class="slide-photo[^"]*" src="([^"]+)" alt="([^"]*)"( loading="lazy")?>/g)];
  assert.deepEqual(imgs.map(m => m[1]), ["/api/photos/a.jpg", "/api/photos/b.jpg", "/api/photos/c.jpg"]);
  assert.equal(imgs[0][2], "Alex and Sam &lt;b&gt;laughing&lt;/b&gt;");
  assert.deepEqual(imgs.map(m => !!m[3]), [false, true, true]);
  assert.match(h, /aria-label="2 of 3"/);
});
test("WS-PH-8: the focus point becomes the nearest ten percent as classes, size becomes width and height", () => {
  const h = fillPhotos("<!--photos:home-->", { home: [{ src: "/api/photos/a.jpg", alt: "x", focus: { x: 33, y: 96 }, width: 600, height: 400 }] });
  assert.match(h, /class="hero-photo fx-30 fy-100"/); assert.match(h, /width="600" height="400"/);
  assert.match(fillPhotos("<!--photos:home-->", { home: [{ src: "/api/photos/a.jpg", alt: "x" }] }), /fx-50 fy-50/);
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  for (let n = 0; n <= 100; n += 10) { assert.match(css, new RegExp(`\\.fx-${n} \\{ --fx: ${n}%; \\}`)); assert.match(css, new RegExp(`\\.fy-${n} \\{ --fy: ${n}%; \\}`)); }
});
test("WS-PG-5/WS-PG-6/WS-LK-6: a person's photo or the round white slot; attire photos, and the visuals note until one exists", () => {
  const party = "<li><!--photos:party:alex-example--></li><li><!--photos:party:sam-example--></li>";
  const out = fillPhotos(party, { "party:sam-example": [{ src: "/api/photos/s.jpg", alt: "Sam", focus: { x: 50, y: 50 } }] });
  assert.match(out, /<li><span class="photo-slot" aria-hidden="true"><\/span><\/li>/);
  assert.match(out, /<li><img class="party-photo fx-50 fy-50" src="\/api\/photos\/s\.jpg" alt="Sam" loading="lazy"><\/li>/);
  const page = "<!--photos:attire:cocktail--><!--photos:attire-note-->";
  assert.equal(fillPhotos(page, {}), '<p class="coming">Visuals to come.</p>');
  const with1 = fillPhotos(page, { "attire:cocktail": L(2) });
  assert.match(with1, /<div class="attire-photos"><img class="attire-photo/); assert.doesNotMatch(with1, /Visuals to come/);
  assert.deepEqual(slotsIn(page + "<!--photos:home-->"), ["attire:cocktail", "home"]);
  assert.equal(fillPhotos("<!--photos:unknown-->", {}), "");
});
test("WS-PG-7/WS-PH-7: the Things To Do map is one picture above the list, tapping opens it full size, and nothing shows without a photo", () => {
  const h = read("things-to-do/index.html");
  assert.ok(h.indexOf("<!--photos:map-->") > h.indexOf("Things To Do</h1>") && h.indexOf("<!--photos:map-->") < h.indexOf('<ol class="places">'), "marker sits between the title and the list");
  assert.equal(fillPhotos("<!--photos:map-->", {}), "");
  const out = fillPhotos("<!--photos:map-->", { map: [{ src: "/api/photos/m.jpg", alt: "Map of Italy with the places numbered", focus: { x: 50, y: 50 }, width: 1200, height: 600 }] });
  assert.match(out, /^<a class="map-link" href="\/api\/photos\/m\.jpg" target="_blank" rel="noopener" aria-label="Open the map full size[^"]*"><img class="map-photo fx-50 fy-50" src="\/api\/photos\/m\.jpg" alt="Map of Italy with the places numbered" width="1200" height="600"><\/a>$/);
  assert.deepEqual(slotsIn(h), ["map"]);
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.map-photo \{[^}]*width: 100%; height: auto/);
});
test("WS-PG-2: the carousel script has previous, next and pause, keys and swipe, and never moves itself with reduced motion", () => {
  const js = readFileSync(new URL("../site/src/carousel.js", import.meta.url), "utf8");
  for (const re of [/Previous photo/, /Next photo/, /Pause slideshow/, /ArrowLeft/, /ArrowRight/, /touchend/, /prefers-reduced-motion/, /focusin/, /mouseenter/, /6000/]) assert.match(js, re);
  assert.doesNotMatch(js, /eval\(|innerHTML|\.style\./);
});

test("WS-PG-3: Schedule groups events under day headings with map links and calendar buttons", () => {
  const h = view.schedule(SAMPLE);
  assert.deepEqual([...h.matchAll(/<h2 class="day-title">([^<]+)</g)].map(m => m[1]), ["Saturday, June 1", "Sunday, June 2"]);
  assert.match(h, /<h3>Welcome Drinks<\/h3>\s*<p class="time">5:00 pm<\/p>/);
  assert.match(h, /href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=The%20Test%20Villa%2C%201%20Sample%20Road%2C%20Testville" target="_blank" rel="noopener">Map/);
  assert.match(h, /Attire: Casual/);
  assert.equal([...h.matchAll(/Add to calendar/g)].length, 3);
  assert.match(h, /href="\/calendar\/welcome\.ics" download/);
});

test("WS-PG-3: each event's .ics has the right time, Europe/Rome zone, title, location and notes", () => {
  const ics = eventIcs(SAMPLE.EVENTS[0].items[0]).replace(/\r\n /g, "");
  assert.match(ics, /DTSTART;TZID=Europe\/Rome:20300601T170000\r\n/);
  assert.match(ics, /DTEND;TZID=Europe\/Rome:20300601T190000\r\n/); // default two hours
  assert.match(ics, /SUMMARY:Welcome Drinks/);
  assert.match(ics, /LOCATION:The Test Villa\\, 1 Sample Road\\, Testville/);
  assert.match(ics, /DESCRIPTION:Bring a \*\*jacket\*\*\\; it gets cool\\, and commas\\, too\\; yes\.\\nAttire: Casual\r\n/);
  assert.match(ics, /TZID:Europe\/Rome/);
  assert.match(eventIcs(SAMPLE.EVENTS[0].items[1]), /DTEND;TZID=Europe\/Rome:20300601T233000/);
  assert.match(eventIcs({ id: "x", name: "Late", start: "2030-06-01T23:00" }), /DTEND;TZID=Europe\/Rome:20300602T010000/);
  const raw = eventIcs(SAMPLE.EVENTS[0].items[0]);
  assert.ok(raw.split("\r\n").every(l => l.length <= 75));
});

test("WS-PG-4: Guest Accommodation shows the villa block with a View button", () => {
  const h = view.accommodation(SAMPLE);
  assert.match(h, /<h2 class="section-title">House Or Rental<\/h2>\s*<!--photos:accommodation:the-test-villa-->\s*<p class="strong">The Test Villa<\/p>/);
  assert.match(h, /<!--photos:accommodation:the-test-villa-->/);
  assert.match(fillPhotos(h, { "accommodation:the-test-villa": [{ src: "/api/photos/v.jpg", alt: "The villa", focus: { x: 50, y: 50 } }] }), /<img class="villa-photo fx-50 fy-50" src="\/api\/photos\/v\.jpg" alt="The villa" loading="lazy">/);
  assert.doesNotMatch(fillPhotos(h, {}), /<img|<!--photos/);
  assert.match(h, /<a class="button" href="https:\/\/villa\.example\.com" target="_blank" rel="noopener">View<\/a>/);
});

test("WS-PG-5: Wedding Party lists the couple first, with photo slots and photos", () => {
  const h = view.weddingParty(SAMPLE);
  assert.deepEqual([...h.matchAll(/class="person">([^<]+)</g)].map(m => m[1]), ["Alex Example", "Sam Example", "Pat Sample"]);
  assert.match(h, /<!--photos:party:sam-example-->/);
});

test("WS-PG-6: Wedding Attire has a block per event and the visuals note", () => {
  const h = read("attire/index.html");
  assert.match(h, /Welcome Drinks[\s\S]*Cocktail[\s\S]*<strong>Ladies:<\/strong> Cocktail dress[\s\S]*<strong>Gentlemen:<\/strong> Jacket, no tie/);
  assert.match(h, /<p>Black tie optional<\/p>/);
  assert.match(h, /<!--photos:attire-note-->/);
});

test("WS-PG-7: Things To Do is the ten destinations in the spec's order, each with region, blurb, attractions", () => {
  assert.deepEqual(THINGS_TO_DO.map(t => t.name), ["Lucca", "Amalfi Coast", "Bologna", "Dolomites", "Florence", "Lake Como", "Milan", "Rome", "Venice", "Verona"]);
  const h = read("things-to-do/index.html");
  assert.deepEqual([...h.matchAll(/<li><h2>([^<]+)<\/h2>/g)].map(m => m[1]), THINGS_TO_DO.map(t => t.name));
  assert.equal([...h.matchAll(/<p class="region">/g)].length, 10);
  assert.equal([...h.matchAll(/Main Attractions:/g)].length, 10);
  assert.equal([...h.matchAll(/>View<\/a>/g)].length, 1); // only where a tourism page is given
  assert.match(h, /<a class="button small" href="https:\/\/tourism\.example\.com\/lucca" target="_blank" rel="noopener">View/);
});

test("WS-PG-8: FAQs are collapsed details in the spec's order, with paragraphs, bold, links and the special answers", () => {
  const ids = ["why-elope", "expenses", "airport", "where-to-stay", "airport-to-villa", "dress-code", "other-events", "how-to-rsvp", "photos", "registry", "contact"];
  for (const dir of [out, real]) {
    const h = readFileSync(join(dir, "faqs/index.html"), "utf8");
    assert.deepEqual([...h.matchAll(/<details id="([^"]+)">/g)].map(m => m[1]), ids);
    assert.doesNotMatch(h, /<details[^>]* open/);
    assert.equal([...h.matchAll(/<summary><h2>/g)].length, 11);
    assert.match(h, /id="faq-deadline"/); assert.match(h, /id="faq-contact"/);
    assert.match(h, /src="\/faqs\.js"/);
    assert.doesNotMatch(h, /\{\{|Answer coming soon/);
  }
  const h = read("faqs/index.html");
  assert.match(h, /id="dress-code"[\s\S]*<strong>[^<]*Welcome Drinks[^<]*Cocktail<\/strong><br>Ladies: Cocktail dress<br>Gentlemen: Jacket, no tie[\s\S]*<strong>Ceremony — Formal<\/strong><br>Black tie optional/);
  assert.match(h, /<strong>all accommodations, meals, and scheduled wedding events from July 12–15 are covered by us!<\/strong>/);
  assert.match(h, /<a href="\/attire">Wedding Attire page<\/a>/);
  assert.match(h, /We won’t be maintaining a traditional registry/);
  assert.equal(FAQS[9].id, "registry");
});

test("WS-PG-9: content is escaped, so text can never become markup; no private details sit in the content files", () => {
  const h = read("index.html");
  assert.match(h, /&lt;script&gt;x&lt;\/script&gt;/);
  for (const f of ["site.mjs", "faqs.mjs", "things-to-do.mjs", "attire.mjs"])
    assert.doesNotMatch(readFileSync(new URL(`../site/content/${f}`, import.meta.url), "utf8"), /@[a-z0-9-]+\.[a-z]{2,}|\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/i, f);
});

test("WS-PG-1/WS-LK-6: with no content every built page still has its heading and no broken image; the details pages say coming soon", () => {
  const none = build(mkdtempSync(join(tmpdir(), "none-")), { ...SAMPLE, HOME: { ...SAMPLE.HOME, loveStory: { subtitle: "", paragraphs: [] } },
    ATTIRE: [], FAQS: FAQS.map(f => ({ ...f, answer: null })) });
  for (const f of ["index.html", "attire/index.html", "things-to-do/index.html", "faqs/index.html"]) {
    const h = readFileSync(join(none, f), "utf8");
    assert.doesNotMatch(h, /<img/, f);
    assert.match(h, /<h1/, f);
  }
  for (const h of [view.schedule({ EVENTS: [] }), view.accommodation({ ACCOMMODATION: [] }), view.weddingParty({ WEDDING_PARTY: [] })]) {
    assert.doesNotMatch(h, /<img/);
    assert.match(h, /<h1/);
  }
  assert.match(view.schedule({ EVENTS: [] }), /posted here soon/);
  assert.equal(existsSync(join(none, "calendar")), false);
  assert.match(readFileSync(join(none, "faqs/index.html"), "utf8"), /Answer coming soon/);
});

test("WS-PG-2 to WS-PG-8: the real public content is in place (Zola text, tourism links); the schedule, villa and party are not in the repository (WS-PG-9)", () => {
  const rd = f => readFileSync(join(real, f), "utf8");
  assert.match(rd("index.html"), /It all started with a swipe…/);
  assert.match(rd("index.html"), /<p class="where">Tuscany, Italy<\/p>/);
  for (const f of ["schedule", "accommodation", "wedding-party"]) assert.equal(existsSync(join(real, f)), false, f);
  assert.equal(existsSync(join(real, "calendar")), false);
  assert.equal([...rd("things-to-do/index.html").matchAll(/href="https:\/\/www\.italia\.it\/en\/[^"]+" target="_blank" rel="noopener">View/g)].length, 10);
  assert.equal([...rd("attire/index.html").matchAll(/<section class="block">/g)].length, 5);
});

test("WS-PG-8, WS-PG-9: /api/site-settings gives the deadline and saved contact lines, read only and never cached", async () => {
  const db = makeDb();
  const get = () => handle(new Request("https://wedding.test/api/site-settings"), { DB: db });
  let r = await get();
  assert.equal(r.status, 200); assert.equal(r.headers.get("cache-control"), "no-store");
  assert.deepEqual(await r.json(), { deadline: "March 14, 2027", contactLines: [] });
  db.sql.prepare("INSERT INTO settings (key, value) VALUES ('contact_lines', ?)").run("Jenna 555-0100\nCameron 555-0101");
  db.sql.prepare("INSERT INTO settings (key, value) VALUES ('rsvp_deadline', '2027-04-01')").run();
  assert.deepEqual(await (await get()).json(), { deadline: "April 1, 2027", contactLines: ["Jenna 555-0100", "Cameron 555-0101"] });
  assert.equal((await handle(new Request("https://wedding.test/api/site-settings", { method: "POST" }), { DB: db })).status, 405);
});

test("WS-PG-8: the FAQ script builds tel: and sms: links from contact lines as text", () => {
  const js = readFileSync(new URL("../site/src/faqs.js", import.meta.url), "utf8");
  assert.match(js, /"tel:"/); assert.match(js, /"sms:"/); assert.match(js, /textContent|createTextNode/); assert.doesNotMatch(js, /innerHTML/);
});
