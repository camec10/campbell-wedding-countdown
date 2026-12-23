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
import { fillPhotos, slotsIn } from "../site/photo-html.mjs";
import { handle } from "../site/worker/index.mjs";
import { HOME as REAL_HOME } from "../site/content/index.mjs";
import { makeDb } from "./helpers.mjs";

const out = build(mkdtempSync(join(tmpdir(), "pages-")), SAMPLE);
const real = build(mkdtempSync(join(tmpdir(), "real-")));
const read = f => readFileSync(join(out, f), "utf8");

test("WS-PG-2: Home has the names stacked with an ampersand, dates, place, countdown, RSVP button and Love Story", () => {
  const h = read("index.html");
  assert.match(h, /<!--photos:home-crest-->\s*<p class="when">/, "the names (or the crest) are filled in at the marker");
  assert.match(fillPhotos("<!--photos:home-crest-->", {}, ["Alex", "Sam"]), /<h1 class="couple"><span>Alex<\/span><span class="amp">&amp;<\/span><span>Sam<\/span><\/h1>/, "no crest: the names stacked with an ampersand");
  assert.match(h, /<p class="when">June 1–3, 2030<\/p>\s*<p class="where">Testville, Nowhere<\/p>/);
  assert.match(h, /id="countdown" data-date="2030-06-01"/);
  for (const u of ["days", "hours", "minutes", "seconds"]) assert.match(h, new RegExp(`data-unit="${u}"`));
  assert.match(h, /<a class="button" href="\/rsvp">RSVP<\/a>/);
  assert.match(h, /<h2 class="section-title">Love Story<\/h2>\s*<p class="subtitle">How we met<\/p>/);
  assert.match(h, /<strong>bold<\/strong>/);
  assert.match(h, /src="\/countdown\.js"/);
});

test("WS-PG-2: the real countdown is to the calendar date July 14, 2027", () => {
  assert.equal(REAL_HOME.countdownDate, "2027-07-14");
});

test("WS-PG-2: the countdown uses the visitor's own time zone: calendar days like the widget, hours to local midnight, across DST", async () => {
  const { execFileSync } = await import("node:child_process");
  const js = readFileSync(new URL("../site/src/countdown.js", import.meta.url), "utf8");
  const harness = `
    const js = ${JSON.stringify(js)}; const vm = require("node:vm");
    const show = (nowIso) => {
      const out = {}; const R = Date;
      const el = { getAttribute: () => "2027-07-14", querySelector: (q) => (out[q] = {}) };
      class D extends R { constructor(...a) { a.length ? super(...a) : super(nowIso); } }
      vm.runInNewContext(js, { document: { getElementById: () => el }, window: { matchMedia: () => ({ matches: true }) }, Date: D, Math });
      return ["days", "hours", "minutes", "seconds"].map(u => out['[data-unit="' + u + '"]'].textContent).join(":");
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

test("WS-PG-2: the countdown is one row of four equal columns (Days, Hours, Minutes, Seconds), each a number over its label, singular at 1, that never wraps or shifts", async () => {
  const h = read("index.html");
  assert.match(h, /<div class="countdown" id="countdown"[^>]*>(<p class="cd-col"><span class="cd-n" data-unit="(days|hours|minutes|seconds)">0<\/span><span class="cd-l" data-label="\2">[A-Za-z]+<\/span><\/p>){4}<\/div>/);
  const order = [...h.matchAll(/data-label="(\w+)">/g)].map(m => m[1]);
  assert.deepEqual(order, ["days", "hours", "minutes", "seconds"]);
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.countdown \{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/); assert.match(css, /\.countdown \{[^}]*tabular-nums/); assert.match(css, /\.cd-n \{[^}]*white-space: nowrap/); assert.match(css, /\.cd-l \{[^}]*white-space: nowrap/);
  const { execFileSync } = await import("node:child_process");
  const js = readFileSync(new URL("../site/src/countdown.js", import.meta.url), "utf8");
  const harness = `
    const js = ${JSON.stringify(js)}; const vm = require("node:vm");
    const out = {}; const R = Date;
    const el = { getAttribute: () => "2027-07-14", querySelector: (q) => (out[q] = {}) };
    class D extends R { constructor(...a) { a.length ? super(...a) : super("2027-07-14T03:59:59Z"); } }
    vm.runInNewContext(js, { document: { getElementById: () => el }, window: { matchMedia: () => ({ matches: true }) }, Date: D, Math });
    console.log(JSON.stringify(["days", "hours", "minutes", "seconds"].map(u => out['[data-unit="' + u + '"]'].textContent + " " + out['[data-label="' + u + '"]'].textContent)));`;
  const got = JSON.parse(execFileSync(process.execPath, ["-e", harness], { env: { ...process.env, TZ: "America/New_York" } }).toString());
  assert.deepEqual(got, ["1 Day", "0 Hours", "0 Minutes", "1 Second"]);
});

test("WS-PG-2: the countdown script counts down, stops at zero and respects reduced motion", () => {
  const js = readFileSync(new URL("../site/src/countdown.js", import.meta.url), "utf8");
  assert.match(js, /Math\.max\(0,/); assert.match(js, /clearInterval/); assert.match(js, /prefers-reduced-motion/);
});

test("WS-PG-2/WS-LK-6/WS-PH-6: pages carry photo markers, never an image; the Worker fills them", () => {
  const h = read("index.html");
  assert.match(h, /<!--photos:home-->/);
  assert.ok(h.indexOf("<!--photos:home-->") < h.indexOf("<!--photos:home-crest-->"));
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
test("WS-PG-2: the carousel is a continuous looping strip with previous, next and pause, keys and swipe, still with reduced motion, and held by a mouse pointer or focus", () => {
  const js = readFileSync(new URL("../site/src/carousel.js", import.meta.url), "utf8");
  for (const re of [/Previous photo/, /Next photo/, /Pause slideshow/, /ArrowLeft/, /ArrowRight/, /prefers-reduced-motion/, /focusin/, /pointerenter/, /pointerType === "mouse"/, /requestAnimationFrame/, /cloneNode/, /aria-hidden/, /scrollBy/]) assert.match(js, re);
  assert.doesNotMatch(js, /setInterval|touchend|\.fade|\.active/);
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.js \.slides \{[^}]*display: flex[^}]*overflow-x: auto[^}]*scrollbar-width: none/);
  assert.match(css, /\.js \.slides \{[^}]*gap: 0[;\s]/); // photos touch: no space between them
  assert.doesNotMatch(css, /\.js \.slides \{[^}]*gap: [1-9]/);
  assert.match(css, /\.js \.slides \.slide-photo \{ height: var\(--strip-h\)/);
  assert.doesNotMatch(js, /eval\(|innerHTML|\.style\./);
});

test("WS-PG-3: Schedule groups events under day headings with no map link and an icon per event, and no calendar buttons", () => {
  const h = view.schedule(SAMPLE);
  assert.deepEqual([...h.matchAll(/<h2 class="day-title">([^<]+)</g)].map(m => m[1]), ["Saturday, June 1", "Sunday, June 2"]);
  assert.match(h, /<h3>(?:<svg[\s\S]*?<\/svg>)?Welcome Drinks<\/h3>\s*<p class="time">5:00 pm<\/p>/);
  assert.match(h, /1 Sample Road, Testville<\/p>/);
  assert.doesNotMatch(h, /Map<|google\.com\/maps/);
  assert.match(h, /Attire: Casual/);
  assert.doesNotMatch(h, /Add to calendar|\.ics/);
});

test("WS-PG-3, WS-LK-1: one curled-end line under each day heading, regular-weight dates, both in the text color, no lines between events", () => {
  const h = view.schedule(SAMPLE).replace(/<svg class="day-frame".*?<\/svg><\/svg>(?=\n?<\/section>)/gs, ""); // the line is judged without the leafy day frame (WS-PG-3), which has its own test
  const days = (h.match(/<h2 class="day-title">/g) || []).length;
  assert.ok(days >= 1);
  assert.equal((h.match(/<svg class="day-rule"[^>]*aria-hidden="true"/g) || []).length, days);
  assert.match(h, /<\/h2>\n<svg class="day-rule"/);
  // Jenna's design: a line whose two mirrored ends copy the top of the J in the crest turned on its side (bud, two curled leaves, flaring neck); one flat color, no gradient.
  assert.equal((h.match(/<g transform="translate\(1\.5 16\) rotate\(-90\) scale\(0\.065\)"/g) || []).length, 2 * days);
  assert.equal((h.match(/<g transform="translate\(330 0\) scale\(-1 1\)"/g) || []).length, days);
  assert.doesNotMatch(h, /<defs|Gradient|url\(#/);
  assert.equal((h.match(/fill="currentColor"/g) || []).length, 3 * days);
  assert.doesNotMatch(h, /<image|href=/);
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.day-title \{[^}]*font-weight: 400[^}]*margin-bottom: 0/);
  assert.doesNotMatch(css, /\.day-title \{[^}]*color:/); // the date headings take the site's text color
  // WS-LK-1: guest page titles are gold and bold (a light stroke); admin titles stay dark gray.
  assert.match(css, /--gold: #B09043/);
  assert.match(css, /\.page-title \{[^}]*color: var\(--gold\)[^}]*-webkit-text-stroke: \.018em currentColor/);
  assert.match(css, /\.admin-page \.page-title \{[^}]*color: var\(--ink\)[^}]*-webkit-text-stroke: 0/);
  assert.doesNotMatch(css, /\.event \{[^}]*border/);
  // The line sits snug under the date, with more room below it than above (the first event's icon sits about 20 px under the line's box: 8 px of event padding plus the 12 px icon margin).
  assert.match(css, /\.day-rule \{[^}]*margin: 0 auto;/);
  // Nearly the full text width on a phone (330 px on a 390 px screen), never wider than 340 px.
  assert.match(css, /\.day-rule \{[^}]*width: 100%; max-width: 340px/);
  assert.match(h, /<svg class="day-rule" viewBox="0 0 330 32"/);
  assert.match(h, /<rect x="15" y="15\.3" width="300" height="1\.4"/); // the thin line is 1.4 px, never under 1 px
  assert.match(css, /\.day-rule \+ \.event \.event-icon \{ margin-top: 12px/);
  assert.match(css, /\.event \{ padding: 8px 0 20px; \}/);
});

test("WS-PG-3: each day and its events sit inside a thin gold frame, with space between days", () => {
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(view.schedule(SAMPLE), /<section class="day"><h2 class="day-title">/);
  assert.match(css, /\.day \{[^}]*border: 1px solid var\(--gold-line\)[^}]*margin: 32px 0/);
  assert.match(css, /--gold-line: #D5C291/);
  assert.match(css, /\.day \{[^}]*padding: 0 22px 14px/); // room inside the frame: the flourishes and vine never touch the text
  assert.match(css, /inset 0 0 0 11px var\(--gold-line\)/); // the inner line, 11 px in
  const sch = view.schedule(SAMPLE);
  assert.equal((sch.match(/M0 0H30V11H11V30H0Z/g) || []).length, 4 * (sch.match(/<section class="day">/g) || []).length); // each corner's fill is only the edge band (L shape), never a square over the text
  assert.doesNotMatch(sch, /<rect width="30" height="30"/);
  assert.equal((sch.match(/<pattern id="vine/g) || []).length, 2 * (sch.match(/<section class="day">/g) || []).length); // a vine pattern for the long and the tall edges
  assert.equal((view.schedule(SAMPLE).match(/<svg class="day-frame" aria-hidden="true"/g) || []).length, (view.schedule(SAMPLE).match(/<section class="day">/g) || []).length); // one decorative leafy frame per day
  assert.match(css, /\.day-frame \{[^}]*pointer-events: none/);
  assert.match(css, /--gold-tint: #FBF6E9/);
  assert.match(css, /\.day \{[^}]*background: var\(--gold-tint\)/);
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
  assert.match(h, /<h2 class="section-title villa-title">Villa Rental<\/h2>\s*<!--photos:accommodation:the-test-villa-->\s*<p class="strong cinzel-line">The Test Villa<\/p>/);
  assert.match(h, /<!--photos:accommodation:the-test-villa-->/);
  assert.doesNotMatch(read("style.css"), /\.villa-title/); // Villa Rental takes the text color, like the other section titles
  assert.match(fillPhotos(h, { "accommodation:the-test-villa": [{ src: "/api/photos/v.jpg", alt: "The villa", focus: { x: 50, y: 50 } }] }), /<img class="villa-photo fx-50 fy-50" src="\/api\/photos\/v\.jpg" alt="The villa" loading="lazy">/);
  assert.doesNotMatch(fillPhotos(h, {}), /<img|<!--photos/);
  const three = [1, 2, 3].map(n => ({ src: `/api/photos/v${n}.jpg`, alt: `Villa ${n}`, focus: { x: 50, y: 50 } }));
  const g = fillPhotos(h, { "accommodation:the-test-villa": three });
  assert.match(g, /<div class="villa-gallery"[^>]*>\s*<img class="villa-photo fx-50 fy-50" src="\/api\/photos\/v1\.jpg"/);
  assert.equal([...g.matchAll(/<a class="villa-thumb" href="\/api\/photos\/v\d\.jpg" target="_blank" rel="noopener"/g)].length, 3);
  assert.equal([...g.matchAll(/aria-current="true"/g)].length, 1);
  assert.match(g, /aria-label="Photo 1 of 3: Villa 1" aria-current="true"/);
  const js = readFileSync(new URL("../site/src/gallery.js", import.meta.url), "utf8");
  for (const re of [/ArrowRight/, /ArrowLeft/, /pointerup/, /preventDefault/, /aria-current/]) assert.match(js, re);
  assert.doesNotMatch(js, /eval\(|innerHTML|\.style\./);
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

test("WS-PG-7/WS-PH-7: the Things To Do map is one picture above the list, tapping opens it full size, and nothing shows without a photo", () => {
  const h = read("things-to-do/index.html");
  assert.ok(h.indexOf("<!--photos:map-->") > h.indexOf("Things To Do</h1>") && h.indexOf("<!--photos:map-->") < h.indexOf('<ol class="places">'), "marker sits between the title and the list");
  assert.match(view.thingsToDo({ THINGS_TO_DO: [] }), /<!--photos:map-->/, "also while the list is empty");
  assert.equal(fillPhotos("<!--photos:map-->", {}), "");
  const out = fillPhotos("<!--photos:map-->", { map: [{ src: "/api/photos/m.jpg", alt: "Map of Italy with the places numbered", focus: { x: 50, y: 50 }, width: 1200, height: 600 }] });
  assert.match(out, /^<a class="map-link" href="\/api\/photos\/m\.jpg" target="_blank" rel="noopener" aria-label="Open the map full size[^"]*"><img class="map-photo fx-50 fy-50" src="\/api\/photos\/m\.jpg" alt="Map of Italy with the places numbered" width="1200" height="600"><\/a>$/);
  assert.deepEqual(slotsIn(h), ["crest", "map", "monogram"], "the header asks for the crest and the footer for the monogram (WS-LK-3)");
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.map-photo \{[^}]*width: 100%; height: auto/);
});
test("WS-PG-7: Things To Do is a ranked list, each with blurb, attractions and a View button only where a tourism page is given", () => {
  const h = read("things-to-do/index.html");
  assert.deepEqual([...h.matchAll(/<li><h2>([^<]+)<\/h2>/g)].map(m => m[1]), ["Testville", "Sample City"]);
  assert.doesNotMatch(h, /class="region"/, "no region line");
  assert.equal([...h.matchAll(/Main Attractions:/g)].length, 2);
  assert.equal([...h.matchAll(/>View<\/a>/g)].length, 1);
  assert.match(h, /<a class="button small" href="https:\/\/tourism\.example\.com\/testville" target="_blank" rel="noopener">View/);
  assert.match(h, /Food &amp; &lt;b&gt;markets&lt;\/b&gt;/, "text is escaped");
});

test("WS-PG-8: FAQs are collapsed details in the saved order, with paragraphs, bold, links and the special answers", () => {
  const h = read("faqs/index.html");
  assert.deepEqual([...h.matchAll(/<details id="([^"]+)">/g)].map(m => m[1]), ["expenses", "dress-code", "how-to-rsvp", "contact", "later"]);
  assert.doesNotMatch(h, /<details[^>]* open/);
  assert.equal([...h.matchAll(/<summary><h2>/g)].length, 5);
  assert.match(h, /id="faq-deadline"/); assert.match(h, /id="faq-contact"/);
  assert.match(h, /src="\/faqs\.js"/);
  assert.doesNotMatch(h, /\{\{/);
  assert.match(h, /id="dress-code"[\s\S]*<strong>[^<]*Welcome Drinks[^<]*Cocktail<\/strong><br>Ladies: Cocktail dress<br>Gentlemen: Jacket, no tie[\s\S]*<strong>Ceremony — Formal<\/strong><br>Black tie optional/);
  assert.match(h, /<strong>Everything at the villa is covered<\/strong>/);
  assert.match(h, /<a href="\/attire">Attire page<\/a>/);
  assert.match(h, /id="later"[\s\S]*Answer coming soon/);
});

test("WS-PG-9: content is escaped, so text can never become markup; no private details sit in the content files", () => {
  const h = read("index.html");
  assert.match(h, /&lt;script&gt;x&lt;\/script&gt;/);
  for (const f of ["site.mjs"])
    assert.doesNotMatch(readFileSync(new URL(`../site/content/${f}`, import.meta.url), "utf8"), /@[a-z0-9-]+\.[a-z]{2,}|\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/i, f);
});

test("WS-PG-1/WS-LK-6: with no content every built page still has its heading and no broken image; the pages say coming soon", () => {
  const none = build(mkdtempSync(join(tmpdir(), "none-")), { ...SAMPLE, HOME: { ...SAMPLE.HOME, photos: [], loveStory: { subtitle: "", paragraphs: [] } },
    ATTIRE: [], THINGS_TO_DO: [], FAQS: [] });
  for (const f of ["index.html", "attire/index.html", "things-to-do/index.html", "faqs/index.html"]) {
    const h = readFileSync(join(none, f), "utf8");
    assert.doesNotMatch(h, /<img/, f);
    assert.match(h, f === "index.html" ? /<!--photos:home-crest-->/ : /<h1/, f);
    if (f !== "index.html") assert.match(h, /posted here soon/, f);
  }
  for (const h of [view.schedule({ EVENTS: [] }), view.accommodation({ ACCOMMODATION: [] }), view.weddingParty({ WEDDING_PARTY: [] })]) {
    assert.doesNotMatch(h, /<img/);
    assert.match(h, /<h1/);
  }
  assert.match(view.schedule({ EVENTS: [] }), /posted here soon/);
  assert.equal(existsSync(join(none, "calendar")), false);
});

test("WS-PG-9: with the real content the build writes only the RSVP page; all other page text is saved in the admin page", () => {
  assert.equal(REAL_HOME.dates, "July 12–15, 2027");
  assert.equal(REAL_HOME.place, "Tuscany, Italy");
  for (const f of ["index.html", "schedule", "accommodation", "wedding-party", "attire", "things-to-do", "faqs", "calendar"]) assert.equal(existsSync(join(real, f)), false, f);
  assert.equal(existsSync(join(real, "rsvp/index.html")), true);
});

test("WS-PG-8, WS-PG-9: /api/site-settings gives the deadline and saved contact lines, read only and never cached", async () => {
  const db = makeDb();
  const get = () => handle(new Request("https://wedding.test/api/site-settings"), { DB: db });
  let r = await get();
  assert.equal(r.status, 200); assert.equal(r.headers.get("cache-control"), "no-store");
  assert.deepEqual(await r.json(), { deadline: "March 15, 2027", contactLines: [], vendors: false });
  db.sql.prepare("INSERT INTO settings (key, value) VALUES ('contact_lines', ?)").run("Jenna 555-0100\nCameron 555-0101");
  db.sql.prepare("INSERT INTO settings (key, value) VALUES ('rsvp_deadline', '2027-04-01')").run();
  assert.deepEqual(await (await get()).json(), { deadline: "April 1, 2027", contactLines: ["Jenna 555-0100", "Cameron 555-0101"], vendors: false });
  assert.equal((await handle(new Request("https://wedding.test/api/site-settings", { method: "POST" }), { DB: db })).status, 405);
});

test("WS-PG-8: the FAQ script builds tel: and sms: links from contact lines as text", () => {
  const js = readFileSync(new URL("../site/src/faqs.js", import.meta.url), "utf8");
  assert.match(js, /"tel:"/); assert.match(js, /"sms:"/); assert.match(js, /textContent|createTextNode/); assert.doesNotMatch(js, /innerHTML/);
});

test("WS-PH-6: photos with width and height attributes still take the shape the style sheet gives them (the attributes must not set the height)", () => {
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.slide-photo, \.hero-photo, \.attire-photo, \.villa-photo, \.villa-thumb-photo \{ height: auto; \}/);
});

test("WS-PG-2: a resize that only changes the height (a phone's address bar) does not restart the carousel; a width change keeps the same photo", async () => {
  const { default: vm } = await import("node:vm");
  const js = readFileSync(new URL("../site/src/carousel.js", import.meta.url), "utf8");
  const mk = () => {
    const n = { children: [], parentNode: null, attrs: {}, offsetLeft: 0, offsetWidth: 100, listeners: {},
      setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute() {}, addEventListener(t, f) { this.listeners[t] = f; },
      querySelector() { return null; }, querySelectorAll() { return []; }, appendChild(c) { c.parentNode = this; this.children.push(c); },
      insertBefore(c, ref) { c.parentNode = this; this.children.splice(this.children.indexOf(ref), 0, c); },
      removeChild(c) { this.children.splice(this.children.indexOf(c), 1); c.parentNode = null; },
      cloneNode() { return mk(); }, matches: () => false };
    return n;
  };
  const strip = mk(), box = mk(), slides = [mk(), mk(), mk()];
  strip.scrollLeft = 0; strip.clientWidth = 400; box.clientWidth = 400;
  strip.querySelectorAll = () => slides;
  strip.scrollBy = () => {};
  slides.forEach((s, i) => { s.parentNode = strip; strip.children.push(s); });
  // Every slide sits after the copies in front: offsetLeft = index of the node in the strip * its width.
  const layout = () => strip.children.forEach((c, i) => { c.offsetLeft = i * box.slideW; });
  box.slideW = 100;
  box.querySelector = () => strip;
  let resize, writes = 0;
  const win = { addEventListener: (t, f) => { if (t === "resize") resize = f; }, matchMedia: () => ({ matches: true }) };
  const origAppend = strip.appendChild.bind(strip), origInsert = strip.insertBefore.bind(strip);
  strip.appendChild = c => { origAppend(c); layout(); };
  strip.insertBefore = (c, r) => { origInsert(c, r); layout(); };
  Object.defineProperty(strip, "scrollLeft", { get() { return this._s || 0; }, set(v) { this._s = v; writes++; } });
  vm.runInNewContext(js, { document: { querySelector: () => box, createElement: () => mk() }, window: win,
    requestAnimationFrame: () => 1, performance: { now: () => 0 } });
  layout();
  strip._s = 150; // a visitor-visible position partway through the originals
  const before = strip.children.length, w0 = writes;
  box.clientHeight = 500;
  resize(); // height only: the width is still 400
  assert.equal(strip._s, 150);
  assert.equal(strip.children.length, before);
  assert.equal(writes, w0);
  box.clientWidth = 300; // a real width change rebuilds, with the strip kept inside the originals
  resize();
  assert.ok(writes > w0);
});

test("WS-PG-8: FAQ questions show a CSS plus that becomes a minus when open, with the native triangle hidden and no animation", () => {
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  const faq = css.split("\n").filter(l => l.startsWith(".faqs"));
  const rule = sel => faq.find(l => l.startsWith(sel + " {"));
  assert.match(rule(".faqs summary"), /list-style: none/);
  assert.match(rule(".faqs summary::-webkit-details-marker"), /display: none/);
  assert.match(rule(".faqs summary::marker"), /content: ""/);
  assert.match(faq.find(l => l.startsWith(".faqs summary::before, .faqs summary::after")), /content: ""[^}]*right: \d+px[^}]*height: 1px/);
  assert.match(rule(".faqs summary::after"), /rotate\(90deg\)/);
  assert.match(rule(".faqs details[open] > summary::after"), /opacity: 0/);
  assert.doesNotMatch(faq.join("\n"), /transition|animation/);
});

test("WS-LK-2/WS-PG-2: the dates and place under the crest are in Cinzel, each on one line", () => {
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  const rule = css.match(/\.when, \.where \{([^}]*)\}/)[1];
  assert.match(rule, /var\(--serif\)/);
  assert.doesNotMatch(rule, /var\(--script\)/);
  assert.match(rule, /white-space: nowrap/);
  assert.match(css, /--serif: "Cinzel"/);
});

test("WS-PG-15 / WS-LK-1: a thin black line sits between vendors, not above the first or below the last", () => {
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.vendor \+ \.vendor \{[^}]*border-top: 1px solid #000/);
  assert.doesNotMatch(css, /(^|\n)\.vendor(:first-child|:last-child)?\s*\{[^}]*border-(top|bottom)/);
  assert.match(css, /\.vendor-photo[^{]*\{[^}]*border-radius: 50%/);
});

test("WS-PG-4: the villa photos sit in the middle of the text column when the screen is wider than the photo, not at its left edge", () => {
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /^\.villa-photo \{[^}]*margin: 8px auto 12px;/m);
  assert.match(css, /^\.villa-gallery \{[^}]*margin: 8px auto 12px;/m);
});
