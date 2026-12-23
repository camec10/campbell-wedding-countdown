// Tests for the website skeleton: WS-PG-1, WS-PG-10, WS-LK-1/2/3/4/5/7, WS-INV-6, WS-INV-8, WS-SC-2 (made-up data only).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fillPhotos } from "../site/photo-html.mjs";
import { build } from "../site/build.mjs";
import { PAGES, pagesFor, SHOW_WEDDING_PARTY } from "../site/pages.mjs";
import { SAMPLE } from "../site/sample/content.mjs";

const out = build(mkdtempSync(join(tmpdir(), "site-")), SAMPLE);
// Built from the sample content, so every page exists. With the real content the build writes only the RSVP page: the Worker serves the rest from the admin details (WS-AD-7, WS-AD-8).
const BUILT = PAGES;
const read = f => readFileSync(join(out, f), "utf8");

test("WS-PG-1/WS-PG-12: the pages in order (seven while Wedding Party is switched off, eight with it on), each at its own address, site title links Home", () => {
  assert.equal(SHOW_WEDDING_PARTY, false);
  assert.deepEqual(PAGES.map(p => p.path), ["/", "/schedule", "/accommodation", "/attire", "/rsvp", "/things-to-do", "/faqs"]);
  assert.deepEqual(PAGES.map(p => p.nav), ["Home", "Schedule", "Guest Accommodation", "Wedding Attire", "RSVP", "Things To Do", "FAQs"]);
  assert.deepEqual(pagesFor(true).map(p => p.path), ["/", "/schedule", "/accommodation", "/wedding-party", "/attire", "/rsvp", "/things-to-do", "/faqs"]);
  assert.deepEqual(pagesFor(true).map(p => p.nav), ["Home", "Schedule", "Guest Accommodation", "Wedding Party", "Wedding Attire", "RSVP", "Things To Do", "FAQs"]);
  for (const p of BUILT) {
    const html = read(p.file);
    const links = [...html.matchAll(/<li><a href="([^"]+)"( aria-current="page")?>([^<]+)<\/a><\/li>/g)];
    assert.deepEqual(links.map(m => m[3]), PAGES.map(q => q.nav), p.path);
    assert.deepEqual(links.filter(m => m[2]).map(m => m[1]), [p.path], `current page on ${p.path}`);
    if (p.path === "/") assert.match(html, /<a class="site-title" href="\/">The Campbell Wedding<\/a>/);
    else assert.match(html, /<header class="site-header">\s*<!--photos:crest-->/, `crest marker in the header on ${p.path}`);
  }
  // WS-LK-3: the crest links Home with its alt text; with none uploaded the header is the text title.
  const crest = [{ src: "/api/photos/c.png", alt: "Our crest", focus: { x: 50, y: 50 }, width: 900, height: 900 }];
  assert.equal(fillPhotos("<!--photos:crest-->", { crest }), '<a class="site-title crest-link" href="/"><img class="header-crest fx-50 fy-50" src="/api/crest" alt="Our crest"></a>');
  assert.equal(fillPhotos("<!--photos:crest-->", {}), '<a class="site-title" href="/">The Campbell Wedding</a>');
});

test("WS-PG-10: the not-found page has a link Home", () => {
  assert.match(read("404.html"), /href="\/">Back to Home/);
});

test("WS-INV-8: every page says noindex, headers say noindex, robots.txt keeps search engines in and AI and scraper bots out", () => {
  for (const f of [...BUILT.map(p => p.file), "404.html"]) assert.match(read(f), /<meta name="robots" content="noindex/, f);
  assert.match(read("_headers"), /^\/\*\n(  .*\n)*  X-Robots-Tag: noindex, nofollow/m);
  const groups = read("robots.txt").trim().split(/\n\s*\n/);
  const everyone = groups.find(g => /^User-agent: \*$/m.test(g));
  assert.match(everyone, /^Allow: \/$/m);
  assert.doesNotMatch(everyone, /^Disallow:\s*\/\s*$/m, "search engines may read the front page");
  for (const bot of ["GPTBot", "ClaudeBot", "CCBot", "Google-Extended", "PerplexityBot", "Bytespider", "AhrefsBot", "SemrushBot"]) {
    const g = groups.find(x => x.includes(`User-agent: ${bot}\n`) || x.includes(`User-agent: ${bot}`)); assert.ok(g, bot); assert.match(g, /^Disallow: \/$/m, bot);
  }
  for (const search of ["Googlebot", "Bingbot", "DuckDuckBot"]) assert.doesNotMatch(read("robots.txt"), new RegExp(`User-agent: ${search}`), search);
  assert.match(read("robots.txt"), /^Sitemap: https:\/\/thecampbellwedding2027\.com\/sitemap\.xml$/m);
  assert.equal(read("sitemap.xml").match(/<loc>/g).length, 1, "only the front page");
});

test("WS-INV-6, WS-LK-2: nothing loads from outside; fonts are self-hosted files", () => {
  const css = read("style.css");
  for (const f of [...BUILT.map(p => p.file), "404.html", "style.css", "menu.js"])
    assert.doesNotMatch(read(f).replace(/<a [^>]*href="https?:[^"]*" target="_blank" rel="noopener">/g, ""), /(src|href)=["']https?:|url\(["']?https?:|@import/i, f); // only links a guest clicks may leave the site (WS-INV-6)
  const files = [...css.matchAll(/url\("(\/fonts\/[^"]+)"\)/g)].map(m => m[1]);
  assert.equal(files.length, 7); // Pinyon Script (cursive), Cinzel (three weights, headings and labels) and Cormorant Garamond (500, 500 italic, 700; paragraphs) (WS-LK-2)
  for (const f of files) assert.ok(existsSync(join(out, f)), f);
  assert.match(css, /--script:[^;]*cursive/);
  assert.match(css, /--serif:[^;]*serif/);
  assert.match(css, /font: 500 20px\/1\.55 var\(--body\)/); // body paragraphs (WS-LK-2)
  assert.ok(readdirSync(join(out, "fonts")).filter(f => f.startsWith("LICENSE")).length >= 2);
});

test("WS-LK-1, WS-LK-5: white ground, #3E3E3E text, contrast at least 4.5:1", () => {
  const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const css = read("style.css");
  assert.match(css, /--ground: #FFFFFF/); assert.match(css, /--ink: #3E3E3E/);
  assert.match(css, /--error: #A3283C/); assert.match(css, /--ok: #2E7D5B/);
  for (const c of ["#3E3E3E", "#A3283C", "#2E7D5B"]) assert.ok(ratio(c, "#FFFFFF") >= 4.5, c);
  assert.ok(ratio("#B09043", "#FFFFFF") >= 3, "the gold is only used for large text (headings of at least 32 px), so 3:1 is enough");
  assert.ok(ratio("#3E3E3E", "#FBF6E9") >= 4.5, "the dark gray text on the very light gold fill of a Schedule day (WS-PG-3)");
  const hexes = new Set(css.match(/#[0-9A-Fa-f]{6}\b/g).map(h => h.toUpperCase()));
  assert.deepEqual([...hexes].sort(), ["#2E7D5B", "#3E3E3E", "#A3283C", "#B09043", "#FBF6E9", "#FFFFFF"]);
});

test("WS-LK-3, WS-LK-4, WS-LK-7: responsive shell, menu button below desktop, no animation", () => {
  const html = read("index.html"), css = read("style.css");
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/);
  assert.match(html, /class="menu-button"[^>]*aria-expanded="false"[^>]*aria-controls="site-nav"/);
  assert.match(css, /@media \(max-width: 899px\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(css, /@keyframes/);
  // The only transitions are the menu panel sliding in (WS-LK-4) and the hidden carousel buttons fading in (WS-PG-2), switched off by reduced motion.
  const transitions = css.match(/transition:[^;]*;/g).filter(t => !/none/.test(t));
  assert.equal(transitions.length, 3);
  assert.equal(transitions.filter(t => /transform/.test(t)).length, 2);
  assert.equal(transitions.filter(t => /opacity/.test(t)).length, 1);
  assert.match(css, /translateX\(100%\)/);
  assert.match(html, /class="menu-close"[^>]*aria-label="Close menu"/);
  // The open menu's small header, then the links in bold Cinzel, like Zola's (WS-LK-4).
  assert.match(html, /<div class="menu-head"><p class="menu-name">The Campbell Wedding<\/p><p>July 12 – 15, 2027<\/p><p>Tuscany, Italy<\/p><\/div>/);
  assert.match(css, /\.js #site-nav a \{[^}]*font: 600 [^}]*var\(--sans\)/);
  assert.match(css, /--sans: "Cinzel"/);
  assert.match(css, /#site-nav \{[^}]*overflow-y: auto/);
  const js = read("menu.js");
  assert.match(js, /Escape/);
  assert.doesNotMatch(js, /eval\(|innerHTML|\.style\./);
  assert.match(html, /<footer class="site-footer"><!--photos:monogram--><\/footer>/, "WS-LK-3: the footer is the monogram marker (text line when none is uploaded)");
  assert.match(fillPhotos(html, {}), /<footer class="site-footer"><p>The Campbell Wedding<\/p><\/footer>/, "WS-LK-3: the footer line");
  assert.doesNotMatch(html, /zola/i);
});

test("WS-LK-6: a photo slot shows plain white, never a broken image", () => {
  const bare = build(mkdtempSync(join(tmpdir(), "bare-")), { ...SAMPLE, HOME: { ...SAMPLE.HOME, photos: [] }, WEDDING_PARTY: SAMPLE.WEDDING_PARTY.map(({ photo, ...p }) => p) });
  for (const p of BUILT) assert.doesNotMatch(readFileSync(join(bare, p.file), "utf8"), /<img/);
});

test("WS-SC-2: security headers on every page, and no inline script or style", () => {
  const h = read("_headers");
  for (const re of [/Content-Security-Policy: .*default-src 'self'/, /frame-ancestors 'none'/, /base-uri 'self'/, /form-action 'self'/,
    /Strict-Transport-Security: max-age=(\d+); includeSubDomains/, /X-Content-Type-Options: nosniff/, /X-Frame-Options: DENY/,
    /Referrer-Policy: /, /Permissions-Policy: camera=\(\), microphone=\(\), geolocation=\(\)/]) assert.match(h, re);
  assert.ok(Number(h.match(/max-age=(\d+)/)[1]) >= 31536000);
  assert.doesNotMatch(h, /unsafe-inline|unsafe-eval/);
  for (const f of [...BUILT.map(p => p.file), "404.html"]) {
    const html = read(f);
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/i, `${f}: inline script`);
    assert.doesNotMatch(html, /\sstyle=|<style|\son[a-z]+=/i, `${f}: inline style or handler`);
  }
});

// A tiny stand-in for the browser to run site/src/menu.js (WS-PG-15).
function runMenu(settings, pathname = "/faqs") {
  const el = (tag, kids = []) => ({ tag, kids, attrs: {}, classList: { toggle() {} }, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] ?? null; }, addEventListener() {},
    appendChild(c) { this.kids.push(c); }, insertBefore(c, ref) { this.kids.splice(ref ? this.kids.indexOf(ref) : this.kids.length, 0, c); }, set href(v) { this.attrs.href = v; }, set textContent(v) { this.text = v; },
    querySelector(sel) { return sel === "a" ? this.kids[0] : sel === "ul" ? list : null; }, querySelectorAll() { return this.kids; }, focus() {} });
  const link = h => ({ ...el("a"), attrs: { href: h } });
  const items = ["/", "/things-to-do", "/faqs"].map(h => el("li", [link(h)]));
  const list = el("ul", items);
  items.forEach(li => Object.defineProperty(li, "nextSibling", { get: () => list.kids[list.kids.indexOf(li) + 1] ?? null }));
  const nav = { ...el("nav"), querySelector: sel => sel === "ul" ? list : null };
  const doc = { querySelector: () => el("button"), getElementById: () => nav, createElement: t => el(t), body: { appendChild() {}, classList: { toggle() {} } }, addEventListener() {} };
  const fetched = [];
  const win = { fetch: async u => { fetched.push(u); return { ok: true, json: async () => settings }; }, matchMedia: null };
  new Function("document", "window", "location", "fetch", readFileSync(new URL("../site/src/menu.js", import.meta.url), "utf8"))(doc, win, { pathname }, win.fetch);
  return { list, fetched };
}

test("WS-PG-15: the menu script adds a Vendors link after Things To Do only when the Worker says a vendor is saved", async () => {
  const yes = runMenu({ vendors: true }, "/vendors");
  await new Promise(r => setTimeout(r, 5));
  assert.deepEqual(yes.fetched, ["/api/site-settings"]);
  assert.deepEqual(yes.list.kids.map(li => li.kids[0].attrs.href), ["/", "/things-to-do", "/vendors", "/faqs"]);
  assert.equal(yes.list.kids[2].kids[0].attrs["aria-current"], "page");
  const no = runMenu({ vendors: false });
  await new Promise(r => setTimeout(r, 5));
  assert.equal(no.list.kids.length, 3);
});

test("WS-LK-2: paragraphs and typed text use Cormorant Garamond; the admin pages stay in a plain serif", () => {
  const css = read("style.css");
  assert.match(css, /--body: "Cormorant Garamond"/);
  assert.match(css, /body \{[^}]*font: 500 20px\/1\.55 var\(--body\)/);
  assert.match(css, /--plain: Georgia/);
  assert.match(css, /input:not\(#_\), textarea:not\(#_\), select:not\(#_\) \{ font-family: var\(--body\)/);
  assert.match(css, /main:has\(\.admin-bar\)[^{]*\{[^}]*--body: var\(--plain\)/);
  assert.match(css, /\.subtitle \{ font-style: italic/);
});

test("WS-LK-2: the Villa name and address, attire event titles (bold) and RSVP step headings are in Cinzel", () => {
  const css = read("style.css");
  assert.match(css, /\.cinzel-line \{ font-family: var\(--serif\)/);
  assert.match(css, /\.attire-title \{ font: 700 [^;]*var\(--serif\)/);
  assert.match(css, /\.step-title \{ font: 600 [^;]*var\(--serif\)/);
  const r = readFileSync(new URL("../site/render.mjs", import.meta.url), "utf8");
  assert.match(r, /class="strong cinzel-line"/);
  assert.match(r, /class="section-title attire-title"/);
  assert.match(readFileSync(new URL("../site/worker/rsvp-views.mjs", import.meta.url), "utf8"), /id="register-title" class="step-title"[\s\S]*id="find-title" class="step-title"/);
});

test("WS-LK-3: the Home title is one line, the Love Story size, and clear of the menu button", () => {
  const css = read("style.css");
  const rule = sel => { const i = css.indexOf("\n" + sel + " {"); return i < 0 ? "" : css.slice(i, css.indexOf("}", i)); };
  const size = /clamp\(2rem, 6vw, 2\.8rem\)/;
  assert.match(rule(".site-title"), /white-space: nowrap/);
  assert.match(rule(".site-title"), size);
  assert.match(rule(".section-title, .day-title"), size, "the same size as the Love Story heading");
  assert.match(css, /--title-size: min\(clamp\(2rem, 6vw, 2\.8rem\), calc\(\(100vw - 124px\) \/ 8\.5\)\);/, "shrinks on a narrow phone to end before the menu button");
  assert.match(css, /\.site-title \{ font-size: var\(--title-size\); \}/);
  assert.match(css, /--icon-h: round\(var\(--cap-h\), 2px\); --icon-w: round\(calc\(var\(--title-size\) \* \.8\), 2px\)/, "the menu icon is as tall as the title's capitals: top bar at their tops, bottom bar on the baseline");
  assert.match(css, /--cap-h: calc\(var\(--title-size\) \* \.73\)/);
  assert.match(css, /--btn-w: max\(44px, var\(--icon-w\)\); --btn-h: max\(44px, var\(--icon-h\)\)/, "the tap area stays at least 44 px");
  assert.match(css, /\.menu-button \{[^}]*top: round\(calc\(var\(--btn-mid\) - var\(--btn-h\) \/ 2\), 1px\)/);
  assert.match(css, /\.menu-close \{[^}]*top: calc\(var\(--btn-mid\) - 24px\)/, "the open menu's X is centred on the button's middle");
  assert.match(rule(".hero"), /margin-top: -32px/, "the photos sit close under the title");
});

test("WS-PG-2/WS-LK-4: the Home photos run edge to edge with no sideways scrolling, and the page runs under an iPhone notch with its text kept clear", () => {
  const css = read("style.css");
  assert.match(css, /\n\.carousel \{[^}]*width: 100vw;[^}]*var\(--bleed\)/);
  assert.match(css, /\n\.hero-photo \{[^}]*width: 100vw;[^}]*var\(--bleed\)/);
  assert.match(css, /\nbody \{ overflow-x: clip;/);
  assert.match(css, /--pad-l: max\(20px, env\(safe-area-inset-left/);
  assert.match(css, /--pad-r: max\(20px, env\(safe-area-inset-right/);
});
