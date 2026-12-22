// Tests for the content pages: WS-PG-2 to WS-PG-9 and the FAQ settings service (made-up content only).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "../site/build.mjs";
import { iconFor, iconSvg, ICON_KEYS } from "../site/icons.mjs";
import * as view from "../site/render.mjs";
import { SAMPLE } from "../site/sample/content.mjs";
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

test("WS-PG-2/WS-LK-6: the Home photo carousel has every photo with alt text, escaped, and only the first loads at once", () => {
  const h = read("index.html");
  assert.match(h, /<div class="carousel" role="group" aria-roledescription="carousel" aria-label="Photos of Alex and Sam">/);
  const imgs = [...h.matchAll(/<li class="slide"[^>]*><img src="([^"]+)" alt="([^"]*)"( loading="lazy")?>/g)];
  assert.deepEqual(imgs.map(m => m[1]), ["/images/home-1.jpg", "/images/home-2.jpg", "/images/home-3.jpg"]);
  assert.equal(imgs[0][2], "Alex and Sam &lt;b&gt;laughing&lt;/b&gt;");
  assert.deepEqual(imgs.map(m => !!m[3]), [false, true, true]);
  assert.match(h, /src="\/carousel\.js"/);
  assert.ok(h.indexOf('class="carousel"') < h.indexOf('class="couple"'));
});

test("WS-PG-2/WS-LK-6: no photos shows nothing, one photo shows a plain picture without controls", () => {
  const one = build(mkdtempSync(join(tmpdir(), "one-")), { ...SAMPLE, HOME: { ...SAMPLE.HOME, photos: SAMPLE.HOME.photos.slice(0, 1) } });
  const h = readFileSync(join(one, "index.html"), "utf8");
  assert.match(h, /<img class="hero-photo" src="\/images\/home-1\.jpg"/);
  assert.doesNotMatch(h, /class="carousel"/);
  assert.doesNotMatch(real_home(), /<img|class="carousel"/);
});
const real_home = () => readFileSync(join(real, "index.html"), "utf8");

test("WS-PG-2: the carousel script has previous, next and pause, keys and swipe, and never moves itself with reduced motion", () => {
  const js = readFileSync(new URL("../site/src/carousel.js", import.meta.url), "utf8");
  for (const re of [/Previous photo/, /Next photo/, /Pause slideshow/, /ArrowLeft/, /ArrowRight/, /touchend/, /prefers-reduced-motion/, /focusin/, /mouseenter/, /6000/]) assert.match(js, re);
  assert.doesNotMatch(js, /eval\(|innerHTML|\.style\./);
});

test("WS-PG-3: Schedule groups events under day headings with map links and an icon per event, and no calendar buttons", () => {
  const h = view.schedule(SAMPLE);
  assert.deepEqual([...h.matchAll(/<h2 class="day-title">([^<]+)</g)].map(m => m[1]), ["Saturday, June 1", "Sunday, June 2"]);
  assert.match(h, /<h3>(?:<svg[\s\S]*?<\/svg>)?Welcome Drinks<\/h3>\s*<p class="time">5:00 pm<\/p>/);
  assert.match(h, /href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=The%20Test%20Villa%2C%201%20Sample%20Road%2C%20Testville" target="_blank" rel="noopener">Map/);
  assert.match(h, /Attire: Casual/);
  assert.doesNotMatch(h, /Add to calendar|\.ics/);
});

test("WS-PG-13: each event gets an inline black-and-white icon: the chosen one, none, or a guess from its name", () => {
  const ev = (name, icon) => ({ id: name, name, time: "5:00 pm", ...(icon ? { icon } : {}) });
  const h = view.schedule({ EVENTS: [{ day: "Day", items: [ev("Welcome Pizza Party"), ev("Pool Party"), ev("Quiet hour"), ev("Pool Party", "none"), ev("Quiet hour", "cake")] }] });
  assert.equal([...h.matchAll(/<svg class="event-icon"/g)].length, 3);
  assert.match(h, /<h3><svg class="event-icon"[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/svg>Welcome Pizza Party<\/h3>/);
  assert.match(h, /<h3>Quiet hour<\/h3>/);
  assert.equal(h.includes("<h3>Pool Party</h3>"), true, "the one set to none has no icon");
  for (const [name, key] of [["Welcome Pizza Party", "pizza"], ["Pool Party", "pool"], ["Cooking Class", "cooking"], ["Villa Check In", "calendar"], ["Al Fresco Dinner", "plate"], ["Wedding", "rings"], ["Farewell Brunch", "coffee"]]) assert.equal(iconFor({ name }), key, name);
  assert.equal(iconFor({ name: "Pool Party", icon: "heart" }), "heart");
  assert.equal(iconFor({ name: "Pool Party", icon: "bogus" }), "pool");
  assert.deepEqual(ICON_KEYS, ["calendar", "plate", "key", "pizza", "cooking", "pool", "dinner", "rings", "coffee", "cocktail", "music", "cake", "camera", "bus", "plane", "sun", "heart"]);
  for (const [name, key] of [["Welcome Drinks", "cocktail"], ["Closing Party", "music"], ["Cake Cutting", "cake"], ["Group Photos", "camera"], ["Airport Shuttle", "bus"], ["Pizza Night", "pizza"]]) assert.equal(iconFor({ name }), key, name);
  assert.equal(iconFor({ name: "Quiet hour" }), null);
  for (const k of ICON_KEYS) assert.match(iconSvg(k), /^<svg [^>]*stroke="currentColor"[^>]*>.+<\/svg>$/, k);
  assert.equal(iconSvg("nope"), "");
});

test("WS-PG-4: Guest Accommodation shows the villa block with a View button", () => {
  const h = view.accommodation(SAMPLE);
  assert.match(h, /<h2 class="section-title">House Or Rental<\/h2>\s*<p class="strong">The Test Villa<\/p>/);
  assert.match(h, /<a class="button" href="https:\/\/villa\.example\.com" target="_blank" rel="noopener">View<\/a>/);
});

test("WS-PG-5: Wedding Party lists the couple first, with photo slots and photos", () => {
  const h = view.weddingParty(SAMPLE);
  assert.deepEqual([...h.matchAll(/class="person">([^<]+)</g)].map(m => m[1]), ["Alex Example", "Sam Example", "Pat Sample"]);
  assert.match(h, /<img class="party-photo" src="\/images\/sam\.jpg" alt="Sam">/);
  assert.match(h, /class="photo-slot" aria-hidden="true"/);
});

test("WS-PG-6: Wedding Attire has a block per event and the visuals note", () => {
  const h = read("attire/index.html");
  assert.match(h, /Welcome Drinks[\s\S]*Cocktail[\s\S]*<strong>Ladies:<\/strong> Cocktail dress[\s\S]*<strong>Gentlemen:<\/strong> Jacket, no tie/);
  assert.match(h, /<p>Black tie optional<\/p>/);
  assert.match(h, /Visuals to come/);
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
  assert.match(h, /alt="Alex and Sam &lt;b&gt;laughing&lt;\/b&gt;"/);
  for (const f of ["site.mjs", "faqs.mjs", "things-to-do.mjs", "attire.mjs"])
    assert.doesNotMatch(readFileSync(new URL(`../site/content/${f}`, import.meta.url), "utf8"), /@[a-z0-9-]+\.[a-z]{2,}|\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/i, f);
});

test("WS-PG-1/WS-LK-6: with no content every built page still has its heading and no broken image; the details pages say coming soon", () => {
  const none = build(mkdtempSync(join(tmpdir(), "none-")), { ...SAMPLE, HOME: { ...SAMPLE.HOME, photos: [], loveStory: { subtitle: "", paragraphs: [] } },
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
