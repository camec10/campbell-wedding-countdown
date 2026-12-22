// Tests for the admin Style screen and the stylesheet it feeds: WS-AD-11, WS-LK-8 (made-up data only).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handleSite } from "../site/worker/index.mjs";
import { KINDS, FONTS, COLORS, standard, resolve, toSaved, styleCss, choicesFromForm, warnings, loadStyle, saveStyle } from "../site/worker/style.mjs";
import { layout } from "../site/worker/layout.mjs";
import { makeDb, makeAccess } from "./helpers.mjs";

const ORIGIN = "https://wedding.test";
const NOW = 1_800_000_000;
const STYLE_CSS = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");

// A signed-in admin plus a visitor with no passcode, over a made-up database.
async function setup() {
  const access = await makeAccess();
  const db = makeDb();
  const env = { DB: db, VISITOR_SALT: "s", ...access.env };
  const token = await access.sign({}, {}, access.privateKey, NOW);
  const call = (path, { method = "GET", data, jwt = token, headers = {} } = {}) =>
    handleSite(new Request(ORIGIN + path, { method, body: data === undefined ? undefined : new URLSearchParams(data).toString(),
      headers: { ...(data !== undefined ? { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN } : {}), ...(jwt ? { "cf-access-jwt-assertion": jwt } : {}), ...headers } }), env, NOW, { ...access.deps, origin: async () => new Response("x") });
  // The form as the screen posts it: every row at the standard look, then the changes.
  const form = (changes = {}, action = "save") => {
    const d = { do: action };
    for (const k of KINDS) { d[`f_${k.key}`] = k.def.f; d[`b_${k.key}`] = String(k.def.b); if (k.color !== false) d[`c_${k.key}`] = k.def.c; }
    return { ...d, ...changes };
  };
  return { db, env, call, form };
}

test("WS-LK-8: with nothing saved the stylesheet is empty, so the site looks exactly as it does today", async () => {
  const s = await setup();
  const r = await s.call("/theme.css", { jwt: null });
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), /^text\/css/);
  assert.equal(await r.text(), "");
  assert.equal(styleCss(standard()), "");
  // Saving the standard look leaves nothing behind either.
  await saveStyle(s.db, standard());
  assert.equal((await s.db.prepare("SELECT value FROM settings WHERE key = 'style'").all()).results.length, 0);
});

test("WS-LK-8: every page links the chosen look after the standard stylesheet, and the file is open like style.css and keeps the security headers", async () => {
  const html = layout({ title: "Schedule", body: "<p>x</p>" });
  assert.ok(html.indexOf('href="/style.css"') < html.indexOf('href="/theme.css"'));
  assert.ok(layout({ title: "Welcome", body: "", bare: true }).includes('href="/theme.css"'), "the sign-in page too");
  const s = await setup();
  const r = await s.call("/theme.css", { jwt: null });
  assert.match(r.headers.get("content-security-policy"), /style-src 'self'/);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal((await s.call("/theme.css", { method: "POST", data: {}, jwt: null })).status, 405);
});

test("WS-LK-8: a saved choice becomes CSS from fixed lists only, with the darker gold and a sensible size and weight", async () => {
  const s = await setup();
  await s.call("/api/admin/style", { method: "POST", data: s.form({ f_page: "cinzel", b_page: "1", c_page: "gold", f_paragraphs: "cinzel" }) });
  const css = await (await s.call("/theme.css", { jwt: null })).text();
  assert.match(css, /\.page-title[^{]*\{[^}]*font-family: "Cinzel"[^}]*font-weight: 700[^}]*color: #946D14/);
  assert.match(css, /font-size: calc\(clamp\(2\.4rem, 8vw, 3\.6rem\) \* 0\.65\)/, "Cinzel is drawn larger than Pinyon, so the size is scaled");
  assert.match(css, /:where\(main\) :where\(p/, "paragraph rule has no weight, so classes on lines like the Villa name still win");
  assert.doesNotMatch(css, /url\(|@import|expression|javascript:|<|\\/);
  // Nothing else changed.
  assert.doesNotMatch(css, /day-title|countdown|#site-nav/);
});

test("WS-LK-8: Pinyon Script on text that is normally capitals or spaced out turns the capitals and spacing off; Bold only thickens it", () => {
  const c = standard();
  c.menu = { f: "pinyon", b: 0, c: "black" };
  c.countdown = { f: "pinyon", b: 1, c: "black" };
  const css = styleCss(c);
  assert.match(css, /#site-nav a[^{]*\{[^}]*text-transform: none[^}]*letter-spacing: normal/);
  assert.match(css, /@media \(max-width: 899px\) \{ html\.js body:not\(:has\([^)]*\)\) #site-nav a/, "the phone menu keeps its own size");
  assert.match(css, /\.cd-n[^{]*\{[^}]*font-weight: 700/);
  assert.doesNotMatch(css.split("\n").find(l => l.includes(".cd-l")) ?? "", /font-weight/, "the small labels have no bold");
});

test("WS-LK-8: the admin pages keep their own plain font (no rule reaches them)", () => {
  const c = standard();
  for (const k of KINDS) c[k.key] = { f: "pinyon", b: 1, c: "gold" };
  const css = styleCss(c);
  for (const line of css.split("\n").filter(l => l.includes("{") && !l.startsWith("@media") && !l.startsWith("/*"))) {
    assert.match(line, /body:not\(:has\(\.admin-bar, \.admin-form, \.photo-slot-admin\)\)/, line.slice(0, 80));
  }
});

test("WS-LK-8: a missing, damaged or odd saved setting gives the standard look and never breaks a page", async () => {
  const s = await setup();
  for (const bad of ["not json", "[]", "null", '"x"', '{"page":"x"}', '{"page":{"f":"comic-sans","b":9,"c":"red"}}', '{"nope":{"f":"cinzel"}}', '{"__proto__":{"f":"cinzel"}}', '{"page":{"f":"__proto__","c":"toString"}}']) {
    await s.db.prepare("INSERT INTO settings (key, value) VALUES ('style', ?1) ON CONFLICT(key) DO UPDATE SET value = ?1").bind(bad).run();
    const r = await s.call("/theme.css", { jwt: null });
    assert.equal(r.status, 200, bad);
    assert.equal(await r.text(), "", bad);
  }
  // One good row among bad ones is still used.
  await s.db.prepare("UPDATE settings SET value = ?1 WHERE key = 'style'").bind('{"page":{"f":"cinzel","b":7},"dates":{"c":"black"}}').run();
  const css = await (await s.call("/theme.css", { jwt: null })).text();
  assert.match(css, /\.page-title/);
  assert.match(css, /\.day-title/);
  // A database that cannot be read gives an empty file, not an error.
  const broken = { prepare() { throw new Error("down"); } };
  assert.deepEqual(await loadStyle(broken), standard());
});

test("WS-AD-11: the Style screen needs the admin sign-in and lists each kind with an example, three lists and a sample", async () => {
  const s = await setup();
  for (const path of ["/api/admin/style", "/api/admin/style/preview.css"]) assert.equal((await s.call(path, { jwt: null })).status, 401, path);
  for (const path of ["/api/admin/style", "/api/admin/style/reset"]) assert.equal((await s.call(path, { method: "POST", data: s.form(), jwt: null })).status, 401, path);
  const r = await s.call("/api/admin/style");
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.ok(KINDS.length >= 8 && KINDS.length <= 10, "about 8 to 10 kinds");
  for (const k of KINDS) {
    assert.ok(html.includes(k.label) && html.includes(k.example), k.key);
    assert.ok(html.includes(`name="f_${k.key}"`) && html.includes(`name="b_${k.key}"`), k.key);
    assert.equal(html.includes(`name="c_${k.key}"`), k.color !== false, k.key);
  }
  assert.match(html, /Pinyon Script \(cursive\) \(standard\)/);
  assert.match(html, />Show preview</);
  assert.match(html, />Save</);
  assert.match(html, /Back to standard for everything/);
  assert.match(html, /href="\/api\/admin\/style\/preview\.css\?/);
  assert.match(html, /<a href="\/api\/admin\/style" aria-current="page">Style<\/a>/);
  assert.doesNotMatch(html, /<[^>]* style=/, "no inline style (content security policy)");
});

test("WS-AD-11: Show preview changes nothing saved, Save keeps it, and the page then uses it", async () => {
  const s = await setup();
  const preview = await s.call("/api/admin/style", { method: "POST", data: s.form({ f_dates: "cinzel" }, "preview") });
  assert.equal(preview.status, 200);
  const html = await preview.text();
  assert.match(html, /preview\. Nothing is saved/);
  assert.match(html, /<option value="cinzel" selected>/, "the boxes keep what was typed");
  assert.equal((await s.db.prepare("SELECT 1 FROM settings WHERE key = 'style'").all()).results.length, 0);
  const css = await (await s.call(html.match(/href="(\/api\/admin\/style\/preview\.css\?[^"]+)"/)[1].replaceAll("&amp;", "&"))).text();
  assert.match(css, /\.style-preview \.day-title \{[^}]*Cinzel/);
  assert.doesNotMatch(css, /body:not/, "the preview aims at the samples only");
  const saved = await s.call("/api/admin/style", { method: "POST", data: s.form({ f_dates: "cinzel" }) });
  assert.equal(saved.status, 303);
  assert.equal(saved.headers.get("location"), "/api/admin/style?done=style");
  assert.deepEqual(JSON.parse((await s.db.prepare("SELECT value FROM settings WHERE key = 'style'").all()).results[0].value), { dates: { f: "cinzel" } });
  assert.match(await (await s.call("/api/admin/style?done=style")).text(), /Style saved/);
  assert.match(await (await s.call("/theme.css", { jwt: null })).text(), /\.day-title/);
});

test("WS-AD-11: Back to standard works for one kind (as a preview) and for everything (saved at once)", async () => {
  const s = await setup();
  await s.call("/api/admin/style", { method: "POST", data: s.form({ f_page: "cinzel", c_dates: "black", b_events: "0" }) });
  const one = await s.call("/api/admin/style", { method: "POST", data: s.form({ f_page: "cinzel", c_dates: "black", b_events: "0" }, "reset-page") });
  const html = await one.text();
  assert.match(html, /Page titles is back to the standard look here\. Tap Save/);
  assert.match(html, /name="f_page">[^]*?<option value="pinyon" selected>/);
  assert.ok(JSON.parse((await s.db.prepare("SELECT value FROM settings WHERE key = 'style'").all()).results[0].value).page, "not saved until Save");
  await s.call("/api/admin/style", { method: "POST", data: s.form({ c_dates: "black", b_events: "0" }) });
  assert.deepEqual(JSON.parse((await s.db.prepare("SELECT value FROM settings WHERE key = 'style'").all()).results[0].value), { dates: { c: "black" }, events: { b: 0 } });
  const all = await s.call("/api/admin/style/reset", { method: "POST", data: {} });
  assert.equal(all.headers.get("location"), "/api/admin/style?done=style_reset");
  assert.equal((await s.db.prepare("SELECT 1 FROM settings WHERE key = 'style'").all()).results.length, 0);
  assert.equal(await (await s.call("/theme.css", { jwt: null })).text(), "");
});

test("WS-AD-11/WS-SC-3: only values from the lists are accepted; anything else is refused and nothing is saved", async () => {
  const s = await setup();
  for (const bad of [{ f_page: "arial" }, { f_page: "cinzel; } body { display:none" }, { b_page: "2" }, { c_page: "red" }, { c_dates: "#fff" }, { f_page: "__proto__" }]) {
    const r = await s.call("/api/admin/style", { method: "POST", data: s.form(bad) });
    assert.equal(r.status, 400, JSON.stringify(bad));
    assert.match(await r.text(), /form-error/);
  }
  assert.equal((await s.db.prepare("SELECT 1 FROM settings WHERE key = 'style'").all()).results.length, 0);
  // A request from another site is refused too (WS-SC-4).
  const cross = await handleSite(new Request(ORIGIN + "/api/admin/style", { method: "POST", body: new URLSearchParams(s.form()).toString(),
    headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://evil.test", "cf-access-jwt-assertion": await (await makeAccess()).sign() } }), s.env, NOW, {});
  assert.ok([401, 403].includes(cross.status));
  // The preview stylesheet ignores junk in its address.
  const css = await (await s.call("/api/admin/style/preview.css?page=comic.9.red&dates=%3Cscript%3E&paragraphs=cormorant.0.black")).text();
  assert.equal(css, "");
  assert.doesNotMatch(css, /script/);
});

test("WS-AD-11: a gentle warning shows for paragraphs in script or capitals, and not for the standard look", async () => {
  assert.deepEqual(warnings(standard()), []);
  const s = await setup();
  for (const [f, word] of [["pinyon", /Cursive is hard to read/], ["cinzel", /every letter as a capital/]]) {
    const html = await (await s.call("/api/admin/style", { method: "POST", data: s.form({ f_paragraphs: f }, "preview") })).text();
    assert.match(html, word);
    assert.match(html, /class="style-warning"/);
  }
  assert.doesNotMatch(await (await s.call("/api/admin/style")).text(), /style-warning/);
});

test("WS-AD-11: the list is the kinds the site uses, and the standard look in it matches site/src/style.css", () => {
  assert.deepEqual(Object.keys(FONTS), ["pinyon", "cinzel", "cormorant"]);
  assert.deepEqual(Object.keys(COLORS), ["black", "gold"]);
  assert.equal(COLORS.gold.value, "#946D14", "the darker gold that reads on white (WS-LK-1)");
  assert.match(STYLE_CSS, /--ink: #3E3E3E/);
  // Every selector the Style screen changes still exists in the stylesheet, so a renamed class can't silently stop working.
  for (const k of KINDS) for (const p of k.parts) for (const sel of p.sel) {
    if (sel.startsWith(":where(main)")) continue;
    const bare = sel.replace(/:not\([^)]*\)/g, "").replace(/^#site-nav a$/, "#site-nav a").trim();
    assert.ok(STYLE_CSS.includes(bare.split(" ").slice(-1)[0].replace(/^#site-nav$/, "#site-nav")) || STYLE_CSS.includes(bare), `${k.key}: ${sel}`);
  }
  // Today's defaults: script for the titles, gold bold for the Schedule dates, Cinzel elsewhere, Cormorant for paragraphs.
  assert.match(STYLE_CSS, /\.page-title \{ font: 400 [^;]*var\(--script\)/);
  assert.match(STYLE_CSS, /\.day-title \{ color: #946D14; font-weight: 700/);
  assert.match(STYLE_CSS, /\.attire-title \{ font: 700 [^;]*var\(--serif\)/);
  assert.match(STYLE_CSS, /\.cinzel-line \{ font-family: var\(--serif\)/);
  assert.match(STYLE_CSS, /\.when, \.where \{ font: 400 [^;]*var\(--serif\)/);
  assert.match(STYLE_CSS, /body \{[^}]*font: 500 20px\/1\.55 var\(--body\)/);
  const d = Object.fromEntries(KINDS.map(k => [k.key, k.def]));
  assert.deepEqual(d.dates, { f: "pinyon", b: 1, c: "gold" });
  assert.equal(d.paragraphs.f, "cormorant");
});

test("WS-AD-11: toSaved keeps only what differs, and resolve brings the rest back", () => {
  const c = standard();
  c.page.f = "cinzel";
  c.dates.c = "black";
  assert.deepEqual(toSaved(c), { page: { f: "cinzel" }, dates: { c: "black" } });
  assert.deepEqual(resolve(toSaved(c)), c);
  assert.deepEqual(choicesFromForm({}).choices, standard());
  assert.equal(choicesFromForm({ f_page: ["cinzel"] }).error !== undefined, true);
});
