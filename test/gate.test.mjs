// Tests for the guest passcode gate: WS-GT-1 to WS-GT-8 (made-up data only).
import test from "node:test";
import assert from "node:assert/strict";
import { handleSite } from "../site/worker/index.mjs";
import { savePasscode, loadGate, hashPasscode, validPasscode, safeNext, isOpenPath, addressGroup } from "../site/worker/gate.mjs";
import { makeDb, makeAccess } from "./helpers.mjs";

const ORIGIN = "https://wedding.test";
const NOW = 1_800_000_000;
const PASSCODE = "Tuscan Sun 27";

// A setup with a database, a fake Pages origin (records what it was asked for) and request helpers.
async function setup({ passcode = PASSCODE } = {}) {
  const access = await makeAccess();
  const db = makeDb();
  const env = { DB: db, VISITOR_SALT: "salt", ...access.env };
  const asked = [];
  const deps = { ...access.deps, origin: async r => { asked.push(new URL(r.url).pathname); return new Response("<h1>page</h1>", { status: 200, headers: { "content-type": "text/html" } }); } };
  if (passcode) await savePasscode(db, passcode, NOW);
  const call = (path, { method = "GET", data, cookie, now = NOW, headers = {} } = {}) =>
    handleSite(new Request(ORIGIN + path, { method, body: data === undefined ? undefined : new URLSearchParams(data).toString(),
      headers: { ...(data !== undefined ? { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN } : {}), ...(cookie ? { cookie } : {}), ...headers } }), env, now, deps);
  const unlock = async (typed = PASSCODE, extra = {}) => call("/api/unlock", { method: "POST", data: { passcode: typed }, ...extra });
  const cookieOf = res => res.headers.get("set-cookie")?.split(";")[0];
  return { db, env, asked, call, unlock, cookieOf, access, token: await access.sign() };
}

test("WS-GT-1: without the passcode, no page, photo, script or RSVP route is served", async () => {
  const s = await setup();
  for (const p of ["/schedule", "/rsvp", "/faqs", "/attire", "/things-to-do", "/accommodation", "/calendar/x.ics", "/carousel.js", "/photos/a.jpg", "/api/photos/a.jpg"]) {
    const r = await s.call(p);
    assert.equal(r.status, p.startsWith("/api/") ? 401 : 303, p);
    if (!p.startsWith("/api/")) assert.match(r.headers.get("location"), /^\/unlock\?next=/, p);
  }
  for (const p of ["/api/site-settings", "/api/rsvp", "/api/rsvp/edit", "/api/photos?slot=home"]) assert.equal((await s.call(p)).status, 401, p);
  assert.equal((await s.call("/api/lookup", { method: "POST", data: { name: "A B" } })).status, 401);
  assert.equal((await s.call("/api/rsvp", { method: "POST", data: {} })).status, 401);
  assert.equal((await s.call("/schedule", { method: "POST", data: {} })).status, 401, "a POST to a page address gets 401, not a redirect");
  assert.deepEqual(s.asked, [], "the origin was never asked for anything");
  assert.equal((await (await s.call("/api/rsvp")).json()).error, "passcode_required");
});

test("WS-GT-1: the unlock page and the files it needs are open; the admin keeps its own sign-in", async () => {
  const s = await setup();
  for (const p of ["/style.css", "/js-flag.js", "/robots.txt", "/fonts/pinyon-script-latin-400-normal.woff2"]) assert.equal((await s.call(p)).status, 200, p);
  const page = await s.call("/unlock");
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /name="passcode"/);
  assert.doesNotMatch(html, /id="site-nav"/, "no site menu before the passcode");
  assert.match(html, /noindex/);
  assert.equal((await s.call("/api/admin/parties")).status, 401, "admin needs Access, not the passcode");
  assert.equal((await s.call("/api/admin/parties", { headers: { "cf-access-jwt-assertion": s.token } })).status, 200, "admin needs no passcode");
  for (const p of ["/unlock", "/api/unlock", "/style.css", "/js-flag.js", "/countdown.js", "/robots.txt", "/fonts/a.woff2"]) assert.ok(isOpenPath(p), p);
  for (const p of ["/", "/menu.js", "/rsvp.js", "/api/rsvp", "/unlock/x", "/fontsx"]) assert.ok(!isOpenPath(p), p);
});

test("WS-GT-2: the right passcode lets a guest in, whatever its case or spacing, and the cookie is signed and HttpOnly", async () => {
  const s = await setup();
  const r = await s.unlock("  tuscan   SUN 27 ");
  assert.equal(r.status, 303);
  assert.equal(r.headers.get("location"), "/rsvp");
  const set = r.headers.get("set-cookie");
  assert.match(set, /^__Host-guest=/);
  for (const a of ["HttpOnly", "Secure", "SameSite=Lax", "Path=/"]) assert.match(set, new RegExp(a));
  const cookie = s.cookieOf(r);
  assert.equal((await s.call("/rsvp", { cookie })).status, 200);
  assert.deepEqual(s.asked, ["/rsvp"]);
  assert.equal((await s.call("/api/rsvp", { cookie })).status, 303, "an RSVP route answers once past the gate (no party yet)");
  assert.equal((await s.call("/api/site-settings", { cookie })).status, 200);
  assert.equal((await s.call("/unlock", { cookie })).status, 303, "already in: the unlock page goes on");
  // wrong, altered, expired, and a cookie for another version
  assert.equal((await s.unlock("wrong")).status, 401);
  assert.equal((await s.call("/schedule", { cookie: cookie.slice(0, -2) + "xx" })).status, 303);
  assert.equal((await s.call("/schedule", { cookie, now: NOW + 91 * 86400 })).status, 303);
  assert.equal((await s.call("/schedule", { cookie: cookie.replace(/^(__Host-guest=)\d+/, "$19") })).status, 303);
  assert.equal((await s.call("/schedule", { cookie: "__Host-rsvp=abc" })).status, 303, "the RSVP cookie is not a guest cookie");
});

test("WS-GT-2: after unlocking a guest goes on to the page they asked for, and only to a page on this site", async () => {
  const s = await setup();
  const r = await s.call("/api/unlock", { method: "POST", data: { passcode: PASSCODE, next: "/rsvp" } });
  assert.equal(r.headers.get("location"), "/rsvp");
  for (const bad of ["https://evil.test/", "//evil.test", "/\\evil.test", "/unlock", "javascript:alert(1)", "rsvp"]) assert.equal(safeNext(bad), "/rsvp", bad);
  assert.equal(safeNext("/schedule?x=1"), "/schedule?x=1");
  assert.equal(safeNext(undefined), "/rsvp");
  assert.equal(safeNext("/"), "/");
  const wrong = await s.call("/api/unlock", { method: "POST", data: { passcode: "no", next: "/rsvp" } });
  assert.equal(wrong.status, 401);
  assert.match(await wrong.text(), /name="next" value="\/rsvp"/);
});

test("WS-GT-3: until a passcode is saved nobody gets in", async () => {
  const s = await setup({ passcode: null });
  const page = await s.call("/unlock");
  assert.equal(page.status, 503);
  assert.match(await page.text(), /Coming soon/);
  assert.equal((await s.call("/")).status, 303);
  assert.equal((await s.unlock("")).status, 503);
  assert.equal((await s.unlock("anything")).status, 503);
  // a cookie from some earlier passcode (version 0) must not work either
  assert.equal((await s.call("/", { cookie: "__Host-guest=0.9999999999.abc" })).status, 303);
  assert.equal((await s.call("/api/rsvp")).status, 401);
  assert.deepEqual(s.asked, []);
});

test("WS-GT-4: wrong guesses are rate limited per visitor", async () => {
  const s = await setup();
  for (let i = 0; i < 10; i++) assert.equal((await s.unlock("nope" + i)).status, 401);
  const r = await s.unlock("nope");
  assert.equal(r.status, 429);
  assert.ok(Number(r.headers.get("retry-after")) >= 1);
  assert.equal((await s.unlock(PASSCODE)).status, 429, "even the right passcode waits");
  assert.equal((await s.unlock(PASSCODE, { now: NOW + 61 })).status, 303, "a minute later it works");
  // 20 wrong ones within an hour pause the visitor for an hour
  const t = await setup();
  for (let i = 0; i < 20; i++) await t.unlock("nope" + i, { now: NOW + i * 61 });
  assert.equal((await t.unlock(PASSCODE, { now: NOW + 20 * 61 })).status, 429);
  assert.equal((await t.unlock(PASSCODE, { now: NOW + 20 * 61 + 3601 })).status, 303);
  // tries older than two hours are deleted on the next try
  const before = t.db.sql.prepare("SELECT COUNT(*) n FROM unlock_attempts").get().n;
  assert.ok(before >= 20);
  await t.unlock("late", { now: NOW + 6 * 3600 });
  assert.equal(t.db.sql.prepare("SELECT COUNT(*) n FROM unlock_attempts WHERE at <= ?").get(NOW + 6 * 3600 - 7200).n, 0);
  assert.equal(t.db.sql.prepare("SELECT COUNT(*) n FROM unlock_attempts").get().n, 1);
  // 600 wrong tries an hour site-wide cannot lock every guest out: a visitor with no wrong tries still gets a share of a reserve of 60
  const u = await setup();
  const ins = u.db.sql.prepare("INSERT INTO unlock_attempts (visitor, at, ok) VALUES (?, ?, 0)");
  for (let i = 0; i < 600; i++) ins.run(`v${i}`, NOW - 10);
  assert.equal((await u.unlock(PASSCODE)).status, 303, "a guest still gets in during a flood of wrong tries");
  const ins2 = u.db.sql.prepare("INSERT INTO unlock_attempts (visitor, at, ok) VALUES (?, ?, 1)");
  for (let i = 0; i < 60; i++) ins2.run(`g${i}`, NOW - 5);
  const capped = await u.unlock(PASSCODE, { now: NOW + 1 });
  assert.equal(capped.status, 429, "the reserve itself is limited");
  assert.ok(Number(capped.headers.get("retry-after")) >= 1);
  // a visitor who already guessed wrong waits while the site-wide cap holds
  const w = await setup();
  const ins3 = w.db.sql.prepare("INSERT INTO unlock_attempts (visitor, at, ok) VALUES (?, ?, 0)");
  for (let i = 0; i < 600; i++) ins3.run(`v${i}`, NOW - 10);
  assert.equal((await w.unlock("nope")).status, 401);
  assert.equal((await w.unlock(PASSCODE, { now: NOW + 61 })).status, 429);
  // right tries never count toward the site-wide cap
  const x = await setup();
  const ins4 = x.db.sql.prepare("INSERT INTO unlock_attempts (visitor, at, ok) VALUES (?, ?, 1)");
  for (let i = 0; i < 700; i++) ins4.run(`v${i}`, NOW - 10);
  assert.equal((await x.unlock(PASSCODE)).status, 303);
});

test("WS-GT-4: an IPv6 visitor is counted by their /64, so rotating addresses gives no fresh tries", () => {
  assert.equal(addressGroup("2001:db8:1:2:aaaa:bbbb:cccc:dddd"), addressGroup("2001:DB8:1:2::1"));
  assert.notEqual(addressGroup("2001:db8:1:2::1"), addressGroup("2001:db8:1:3::1"));
  assert.equal(addressGroup("2001:db8::1"), addressGroup("2001:db8:0:0:9::2"));
  assert.equal(addressGroup("203.0.113.9"), "203.0.113.9");
  assert.equal(addressGroup("::ffff:203.0.113.9"), "203.0.113.9");
});

test("WS-GT-5: the passcode is stored only as a salted hash and changing it signs everyone out", async () => {
  const s = await setup();
  const cookie = s.cookieOf(await s.unlock());
  const rows = JSON.stringify(s.db.sql.prepare("SELECT * FROM settings").all());
  assert.doesNotMatch(rows, /tuscan/i);
  const g = await loadGate(s.db);
  assert.equal(g.hash, await hashPasscode(PASSCODE, g.salt));
  assert.notEqual(g.hash, await hashPasscode(PASSCODE, "other"));
  assert.equal(await hashPasscode("TUSCAN SUN 27", g.salt), g.hash);
  assert.equal((await s.call("/", { cookie })).status, 200);
  await savePasscode(s.db, "New Words", NOW + 10);
  assert.equal((await s.call("/schedule", { cookie })).status, 303, "old cookie no longer works");
  assert.equal((await s.unlock(PASSCODE)).status, 401);
  const again = await s.unlock("new words");
  assert.equal(again.status, 303);
  assert.equal((await s.call("/", { cookie: s.cookieOf(again) })).status, 200);
});

test("WS-GT-6: the admin Passcode screen sets the passcode, never shows it, and refuses a bad one", async () => {
  const s = await setup({ passcode: null });
  const h = { "cf-access-jwt-assertion": s.token };
  const view = await s.call("/api/admin/passcode", { headers: h });
  assert.equal(view.status, 200);
  assert.match(await view.text(), /No passcode is set yet/);
  assert.equal((await s.call("/api/admin/passcode", { method: "POST", data: { passcode: "abcd" } })).status, 401, "needs Access");
  assert.equal((await s.call("/api/admin/passcode", { method: "POST", data: { passcode: "abc" }, headers: h })).status, 400);
  assert.equal((await s.call("/api/admin/passcode", { method: "POST", data: { passcode: "x".repeat(65) }, headers: h })).status, 400);
  assert.equal((await s.call("/api/admin/passcode", { method: "POST", data: { passcode: "a\u0007bcd" }, headers: h })).status, 400);
  assert.equal((await loadGate(s.db)).set, false);
  const ok = await s.call("/api/admin/passcode", { method: "POST", data: { passcode: "Secret Words" }, headers: h });
  assert.equal(ok.status, 303);
  const after = await (await s.call("/api/admin/passcode", { headers: h })).text();
  assert.match(after, /A passcode is set/);
  assert.doesNotMatch(after, /Secret Words/i);
  assert.equal((await s.unlock("secret words")).status, 303);
  assert.deepEqual(validPasscode("  four "), { passcode: "four" });
});

test("WS-GT-7: pages answer noindex and the security headers, and a POST must come from the site", async () => {
  const s = await setup();
  const r = await s.call("/unlock");
  for (const h of ["content-security-policy", "strict-transport-security", "x-content-type-options", "x-frame-options", "referrer-policy"]) assert.ok(r.headers.get(h), h);
  assert.match(r.headers.get("x-robots-tag"), /noindex/);
  assert.equal((await s.call("/api/unlock", { method: "POST", data: { passcode: PASSCODE }, headers: { origin: "https://evil.test" } })).status, 403);
  assert.equal((await s.call("/api/unlock")).status, 405);
  assert.match(await r.text(), /<input id="passcode" name="passcode" type="password"/);
  const admin = await (await s.call("/api/admin/passcode", { headers: { "cf-access-jwt-assertion": s.token } })).text();
  assert.match(admin, /<input id="passcode" name="passcode" type="text"/, "the admin box shows what is typed");
  const bare = await handleSite(new Request(ORIGIN + "/api/unlock", { method: "POST", body: PASSCODE, headers: { origin: ORIGIN, "content-type": "text/plain" } }), s.env, NOW, {});
  assert.equal(bare.status, 403);
});

test("WS-GT-1: the site stays closed when the Worker has no database or secret", async () => {
  const r = await handleSite(new Request(ORIGIN + "/"), {}, NOW, { origin: async () => new Response("leak") });
  assert.equal(r.status, 503);
  assert.notEqual(await r.text(), "leak");
});

test("WS-GT-1/WS-INV-2: the pages are the Worker's own assets, read only after the gate, and no file is served ahead of it", async () => {
  const toml = (await import("node:fs")).readFileSync(new URL("../site/worker/wrangler.toml", import.meta.url), "utf8");
  assert.match(toml, /^\[assets\]/m);
  assert.match(toml, /^binding = "ASSETS"/m);
  assert.match(toml, /^run_worker_first = true/m, "every request must reach the Worker first");
  assert.match(toml, /^directory = "\.\.\/dist"/m);

  const asked = [];
  const s = await setup();
  s.env.ASSETS = { fetch: async r => { asked.push(new URL(r.url).pathname); return new Response("<h1>asset</h1>", { headers: { "content-type": "text/html", "cache-control": "public, max-age=0, must-revalidate" } }); } };
  const call = (path, cookie) => handleSite(new Request(ORIGIN + path, { headers: cookie ? { cookie } : {} }), s.env, NOW, {});
  assert.equal((await call("/rsvp")).status, 303);
  assert.deepEqual(asked, [], "a file is not read without the passcode");
  const cookie = s.cookieOf(await s.unlock());
  const res = await call("/rsvp", cookie);
  assert.equal(res.status, 200);
  assert.deepEqual(asked, ["/rsvp"]);
  assert.equal(await res.text(), "<h1>asset</h1>");
  assert.match(res.headers.get("content-security-policy"), /default-src 'self'/);
  assert.match(res.headers.get("x-robots-tag"), /noindex/);
  assert.equal(res.headers.get("cache-control"), "public, max-age=0, must-revalidate", "the file's own cache rule is kept");
  // without the assets binding nothing is served, and nothing is fetched from elsewhere
  delete s.env.ASSETS;
  assert.equal((await call("/rsvp", cookie)).status, 503);
});

test("WS-GT-2: the passcode page centers its text, label, box, button and error message", async () => {
  const { unlockPage } = await import("../site/worker/gate-views.mjs");
  const html = unlockPage({ error: "That passcode isn’t right. Please try again." });
  assert.match(html, /<form class="rsvp-form unlock-form"/);
  assert.match(html, /class="form-error unlock-error"/);
  const css = (await import("node:fs")).readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.unlock-form, \.unlock-error \{ text-align: center; \}/);
});

test("WS-GT-2: the passcode page shows the Home countdown below the Submit button, with its script, and the Coming soon page does not", async () => {
  const { unlockPage } = await import("../site/worker/gate-views.mjs");
  const html = unlockPage({});
  assert.match(html, /<button class="button" type="submit">Submit<\/button><\/p>\n<\/form>\n<div class="countdown" id="countdown" data-date="2027-07-14"/);
  assert.match(html, /data-unit="days"[\s\S]*data-unit="hours"[\s\S]*data-unit="minutes"[\s\S]*data-unit="seconds"/);
  assert.doesNotMatch(unlockPage({ closed: true }), /countdown/);
  const s = await setup();
  const front = await (await s.call("/")).text();
  assert.match(front, /<script src="\/countdown\.js" defer><\/script>/);
  assert.equal((await s.call("/countdown.js")).status, 200, "the script is open without the passcode");
});

test("WS-INV-8, WS-GT-1: the front address shows the passcode page itself, and only it may be listed by search engines", async () => {
  const s = await setup();
  const front = await s.call("/");
  assert.equal(front.status, 200, "no redirect: search engines list the front address");
  const html = await front.text();
  assert.match(html, /name="passcode"/);
  assert.doesNotMatch(html, /<h1>page<\/h1>/, "nothing from the site itself");
  assert.deepEqual(s.asked, [], "no file was fetched");
  assert.match(html, /<meta name="robots" content="index, nofollow, noarchive, noimageindex, noai, noimageai">/);
  assert.match(html, /<meta name="description" content="[^"]+">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/thecampbellwedding2027\.com\/">/);
  assert.match(front.headers.get("x-robots-tag"), /^index, nofollow/);
  assert.doesNotMatch(front.headers.get("x-robots-tag"), /noindex/);
  assert.match(html, /<title>The Campbell Wedding<\/title>/);
  assert.doesNotMatch(html.slice(html.indexOf("<main>")), /Love Story|\b(?:schedule|attire)\b/i, "no guest content on the public page");
  // Everything else stays noindex: other addresses, the sign-in page's other forms, a query, the closed page, the APIs.
  for (const p of ["/unlock", "/unlock?next=%2Fschedule", "/schedule", "/rsvp", "/?x=1", "/api/rsvp", "/api/crest", "/nothing"]) {
    const r = await s.call(p);
    assert.match(r.headers.get("x-robots-tag"), /noindex/, p);
    assert.doesNotMatch(await r.text(), /content="index/, p);
  }
  const closed = await (await setup({ passcode: "" })).call("/");
  assert.match(closed.headers.get("x-robots-tag"), /noindex/, "no passcode set: nothing to list");
  const sitemap = await s.call("/sitemap.xml");
  assert.equal(sitemap.status, 200, "the sitemap is open without the passcode");
});

test("WS-GT-9: one POST from the site clears both cookies and nothing else changes; there is no guest sign-out page", async () => {
  const s = await setup();
  const guest = s.cookieOf(await s.unlock());
  const gone = await s.call("/sign-out");
  assert.equal(gone.status, 303, "no guest sign-out page: an address like any other");
  assert.match(gone.headers.get("location"), /^\/unlock\?next=/);
  assert.equal((await s.call("/api/sign-out")).status, 405, "a link or preload cannot sign anyone out");
  const foreign = await s.call("/api/sign-out", { method: "POST", data: {}, headers: { origin: "https://evil.test" } });
  assert.equal(foreign.status, 403);
  const out = await s.call("/api/sign-out", { method: "POST", data: {}, cookie: guest });
  assert.equal(out.status, 303);
  assert.equal(out.headers.get("location"), "/");
  const cookies = out.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.ok(cookies.some(c => c.startsWith("__Host-guest=;") && /Max-Age=0/.test(c) && /HttpOnly/.test(c) && /Secure/.test(c)));
  assert.ok(cookies.some(c => c.startsWith("__Host-rsvp=;") && /Max-Age=0/.test(c)));
  assert.equal((await s.call("/api/sign-out", { method: "POST", data: {} })).status, 303, "already signed out is fine");
  assert.equal((await s.call("/schedule")).status, 303, "without the cookie the gate closes again");
  assert.equal((await s.call("/schedule", { cookie: guest })).status, 200, "the passcode is untouched, so the same passcode still works");
});

test("WS-GT-9: the admin bar ends with a Sign out tab, and its screen keeps all the tabs", async () => {
  const s = await setup();
  const html = await (await s.call("/api/admin/parties", { headers: { "cf-access-jwt-assertion": s.token } })).text();
  assert.match(html, /<a href="\/api\/admin\/sign-out">Sign out<\/a><\/nav>/);
  const so = await s.call("/api/admin/sign-out", { headers: { "cf-access-jwt-assertion": s.token } });
  assert.equal(so.status, 200);
  const soHtml = await so.text();
  assert.match(soHtml, /<a href="\/api\/admin\/sign-out" aria-current="page">Sign out<\/a>/);
  for (const t of ["Parties", "Site details", "Photos", "Emails", "Settings", "Passcode"]) assert.match(soHtml, new RegExp(`>${t}</a>`), t);
  assert.match(soHtml, /href="\/cdn-cgi\/access\/logout"/);
  assert.match(soHtml, /action="\/api\/sign-out"/);
  assert.equal((await s.call("/api/admin/sign-out")).status, 401, "behind the Access check");
});
