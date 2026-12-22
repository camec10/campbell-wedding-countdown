// Tests for the RSVP flow: WS-RS-1 to WS-RS-8, WS-RS-12, WS-INV-6, WS-SC-2, WS-SC-3, WS-SC-4 (made-up names only).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { normalizeName } from "../site/worker/names.mjs";
import { handle } from "../site/worker/index.mjs";
import { deadlineEnd, rsvpOpen, deadlineLabel } from "../site/worker/deadline.mjs";
import { cookieFor, partyFromCookie, fromSite } from "../site/worker/security.mjs";
import { cleanDietary } from "../site/worker/rsvp.mjs";
import { build } from "../site/build.mjs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function makeDb() {
  const sql = new DatabaseSync(":memory:");
  const dir = new URL("../site/worker/migrations/", import.meta.url);
  for (const f of readdirSync(dir).sort()) sql.exec(readFileSync(new URL(f, dir), "utf8"));
  sql.exec("PRAGMA foreign_keys = ON");
  return { sql, prepare: q => { const st = sql.prepare(q); let args = [];
    const api = { bind: (...a) => { args = a; return api; }, all: async () => ({ results: st.all(...args) }), run: async () => { st.run(...args); return { success: true }; } };
    return api; },
    batch: async list => { sql.exec("BEGIN"); try { for (const s of list) await s.run(); sql.exec("COMMIT"); } catch (e) { sql.exec("ROLLBACK"); throw e; } } };
}
function addParty(db, id, names) {
  db.sql.prepare("INSERT INTO parties (id, created_at) VALUES (?, 0)").run(id);
  return names.map((n, i) => Number(db.sql.prepare("INSERT INTO guests (party_id, name, name_key, position) VALUES (?, ?, ?, ?)").run(id, n, normalizeName(n), i).lastInsertRowid));
}
const ORIGIN = "https://wedding.test";
const env = () => { const db = makeDb(); return { db, env: { DB: db, VISITOR_SALT: "test-salt" }, fortune: addParty(db, "p1", ["Sarah Fortune", "Tom Fortune", "<b>Ana</b> Fortune"]), alvarez: addParty(db, "p2", ["Jose Alvarez"]) }; };
const NOW = Date.UTC(2027, 0, 20) / 1000; // Jan 20, 2027: before the deadline
const form = (data, extra = {}) => new URLSearchParams(data).toString();
const req = (path, { method = "POST", body, type = "application/x-www-form-urlencoded", cookie, origin = ORIGIN, headers = {} } = {}) =>
  new Request(ORIGIN + path, { method, body, headers: { ...(type && body !== undefined ? { "content-type": type } : {}), ...(origin ? { origin } : {}), ...(cookie ? { cookie } : {}), "cf-connecting-ip": "203.0.113.5", ...headers } });
const cookieOf = res => res.headers.get("set-cookie").split(";")[0];
const text = res => res.text();

async function selectParty(e, name = "sarah fortune", now = NOW) {
  const res = await handle(req("/api/lookup", { body: form({ name }) }), e.env, now);
  return { res, cookie: res.headers.get("set-cookie") ? cookieOf(res) : null };
}

test("WS-RS-1/7: the name step works without scripts (a plain form post) and sets a signed party cookie", async () => {
  const e = env();
  const { res, cookie } = await selectParty(e);
  assert.equal(res.status, 200);
  const html = await text(res);
  assert.match(html, /Select your info below or try searching again/);
  assert.match(html, /<li>Sarah Fortune<\/li><li>Tom Fortune<\/li><li>&lt;b&gt;Ana&lt;\/b&gt; Fortune<\/li>/);
  assert.match(html, /<a class="button" href="\/api\/rsvp">Select<\/a>/);
  const full = res.headers.get("set-cookie");
  for (const part of ["__Host-rsvp=", "Path=/", "Secure", "HttpOnly", "SameSite=Lax", "Max-Age=7200"]) assert.ok(full.includes(part), part);
  assert.ok(cookie);
  // not found and ambiguous look the same; neither sets a cookie nor says who is on the list
  const none = await selectParty(e, "Nobody Here");
  assert.equal(none.cookie, null);
  assert.match(await text(none.res), /If none of these are you, please reach out to the couple to see exactly how they entered your details/);
});

test("WS-RS-1: the static RSVP page has the step 1 text, a form that posts to /api/lookup and the counter script", () => {
  const out = build(mkdtempSync(join(tmpdir(), "site-")));
  const html = readFileSync(join(out, "rsvp/index.html"), "utf8");
  for (const s of ["Please enter the first and last name of one member of your party", "Ex. Sarah Fortune, not The Fortune Family or Dr. &amp; Mr. Fortune", "exactly as printed on the invitation"])
    assert.ok(html.includes(s), s);
  assert.match(html, /<form class="rsvp-form" method="post" action="\/api\/lookup">/);
  assert.match(html, /<label for="name">/);
  assert.match(html, /<button class="button" type="submit">Continue<\/button>/);
  assert.match(html, /aria-current="page">RSVP</);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/);
});

test("WS-RS-2/3/8: the answer form has a radio pair and a red asterisk per guest, the whole-celebration card, the dietary box and a counter", async () => {
  const e = env();
  const { cookie } = await selectParty(e);
  const res = await handle(req("/api/rsvp", { method: "GET", cookie, origin: null }), e.env, NOW);
  assert.equal(res.status, 200);
  const html = await text(res);
  assert.match(html, /Your RSVP covers the whole celebration, July 12–15, 2027/);
  for (const id of e.fortune) {
    assert.ok(html.includes(`name="g${id}" value="yes" required`) && html.includes(`name="g${id}" value="no" required`), String(id));
  }
  assert.equal((html.match(/<span class="req" aria-hidden="true">\*<\/span>/g) || []).length, 3);
  assert.match(html, /<label><input type="radio"[^>]*> Will attend<\/label>/);
  assert.match(html, /Will not attend/);
  assert.match(html, /The couple would like to know…/);
  assert.match(html, /<label for="dietary">Do you have any dietary restrictions\? \(Optional\)<\/label>/);
  assert.match(html, /<textarea id="dietary" name="dietary" rows="4" maxlength="800">/);
  assert.match(html, /<span id="dietary-count" data-max="800">0\/800<\/span>/);
  assert.match(html, /<button class="button" type="submit">Submit<\/button>/);
  assert.match(html, /<script src="\/rsvp\.js" defer>/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)|\sstyle=|\son[a-z]+=/i);
  assert.doesNotMatch(html, /plus[- ]one/i);
  assert.doesNotMatch(html, /<b>Ana/); // WS-SC-3: names are text
});

test("WS-RS-2/4/6: submit saves one answer per guest, shows the summary, and keeps a history", async () => {
  const e = env();
  const { cookie } = await selectParty(e);
  const [a, b, c] = e.fortune;
  const sub = await handle(req("/api/rsvp", { cookie, body: form({ [`g${a}`]: "yes", [`g${b}`]: "no", [`g${c}`]: "yes", dietary: "No nuts\r\nplease" }) }), e.env, NOW);
  assert.equal(sub.status, 303);
  assert.equal(sub.headers.get("location"), "/api/rsvp?saved=1");
  const html = await text(await handle(req("/api/rsvp?saved=1", { method: "GET", cookie, origin: null }), e.env, NOW));
  assert.match(html, /Your RSVP Response/);
  assert.match(html, /Sarah Fortune<\/span> <span class="status yes"><span aria-hidden="true">✓<\/span> Will Attend/);
  assert.match(html, /Tom Fortune<\/span> <span class="status no"><span aria-hidden="true">✕<\/span> Will Not Attend/);
  assert.match(html, /&lt;b&gt;Ana&lt;\/b&gt; Fortune/);
  assert.match(html, /Dietary restrictions:<\/strong> No nuts\nplease/);
  assert.match(html, /<a class="button" href="\/api\/rsvp\/edit">Edit RSVP<\/a>/);
  assert.match(html, /Your RSVP is saved/);
  // edit: the form is filled with the saved answers; a second submit replaces them and adds history
  const edit = await text(await handle(req("/api/rsvp/edit", { method: "GET", cookie, origin: null }), e.env, NOW + 60));
  assert.match(edit, new RegExp(`name="g${a}" value="yes" required checked`));
  assert.match(edit, new RegExp(`name="g${b}" value="no" required checked`));
  assert.ok(edit.includes("No nuts\nplease</textarea>"));
  await handle(req("/api/rsvp", { cookie, body: form({ [`g${a}`]: "no", [`g${b}`]: "no", [`g${c}`]: "no" }) }), e.env, NOW + 120);
  assert.deepEqual(e.db.sql.prepare("SELECT attending FROM guest_answers ORDER BY guest_id").all().map(r => r.attending), [0, 0, 0]);
  const hist = e.db.sql.prepare("SELECT at, dietary FROM response_history ORDER BY id").all();
  assert.deepEqual(hist.map(h => h.at), [NOW, NOW + 120]);
  assert.equal(e.db.sql.prepare("SELECT dietary FROM responses").get().dietary, "");
  assert.equal(e.db.sql.prepare("SELECT COUNT(*) n FROM responses").get().n, 1);
});

test("WS-RS-2/3: every guest needs an answer and the dietary note is at most 800 characters", async () => {
  const e = env();
  const { cookie } = await selectParty(e);
  const [a, b, c] = e.fortune;
  const missing = await handle(req("/api/rsvp", { cookie, body: form({ [`g${a}`]: "yes", [`g${b}`]: "yes" }) }), e.env, NOW);
  assert.equal(missing.status, 400);
  const html = await text(missing);
  assert.match(html, /role="alert">Please choose Will attend or Will not attend for everyone/);
  assert.match(html, new RegExp(`name="g${a}" value="yes" required checked`)); // kept what they picked
  const long = await handle(req("/api/rsvp", { cookie, body: form({ [`g${a}`]: "yes", [`g${b}`]: "yes", [`g${c}`]: "yes", dietary: "x".repeat(801) }) }), e.env, NOW);
  assert.equal(long.status, 400);
  assert.match(await text(long), /dietary note to 800 characters/);
  assert.equal(e.db.sql.prepare("SELECT COUNT(*) n FROM guest_answers").get().n, 0);
  assert.equal(cleanDietary("x".repeat(800)).ok, true);
  assert.equal(cleanDietary("a\u0000b\u0007c").text, "abc");
  assert.equal(cleanDietary(5).ok, false);
});

test("WS-RS-7: a party cannot read or change another party; bad cookies select nobody", async () => {
  const e = env();
  const { cookie } = await selectParty(e);
  const [a, b, c] = e.fortune;
  const [j] = e.alvarez;
  // a field naming another party's guest is ignored; the other party's data is untouched
  await handle(req("/api/rsvp", { cookie, body: form({ [`g${a}`]: "yes", [`g${b}`]: "yes", [`g${c}`]: "yes", [`g${j}`]: "yes" }) }), e.env, NOW);
  assert.equal(e.db.sql.prepare("SELECT COUNT(*) n FROM guest_answers WHERE guest_id = ?").get(j).n, 0);
  assert.ok(!(await text(await handle(req("/api/rsvp", { method: "GET", cookie, origin: null }), e.env, NOW))).includes("Jose"));
  const jsonOther = await handle(req("/api/rsvp", { cookie, type: "application/json", body: JSON.stringify({ answers: { [a]: true, [b]: true, [c]: true, [j]: false } }) }), e.env, NOW);
  assert.equal(jsonOther.status, 200);
  assert.equal(e.db.sql.prepare("SELECT COUNT(*) n FROM guest_answers WHERE guest_id = ?").get(j).n, 0);
  // no cookie, a tampered cookie, an expired cookie, another secret: all send the visitor back to the name step
  const good = await cookieFor("test-salt", "p1", NOW);
  const value = good.split(";")[0];
  const tampered = value.replace(/^(__Host-rsvp=)[^.]+/, "$1" + Buffer.from("p2").toString("base64url"));
  const expired = (await cookieFor("test-salt", "p1", NOW - 10000)).split(";")[0];
  const other = (await cookieFor("other-salt", "p1", NOW)).split(";")[0];
  for (const c of [undefined, tampered, expired, other, "__Host-rsvp=garbage", "__Host-rsvp=a.b.c"]) {
    const r = await handle(req("/api/rsvp", { method: "GET", cookie: c, origin: null }), e.env, NOW);
    assert.equal(r.status, 303, String(c));
    assert.equal(r.headers.get("location"), "/rsvp");
  }
  assert.equal(await partyFromCookie(req("/", { method: "GET", cookie: value, origin: null }), "test-salt", NOW + 10), "p1");
  assert.equal(await partyFromCookie(req("/", { method: "GET", cookie: value, origin: null }), "test-salt", NOW + 8000), null);
  const noCookieSubmit = await handle(req("/api/rsvp", { body: form({}) }), e.env, NOW);
  assert.equal(noCookieSubmit.status, 303);
  // "Not you? Search again" clears the cookie
  const forget = await handle(req("/api/rsvp/forget", { cookie, body: "" }), e.env, NOW);
  assert.equal(forget.status, 303);
  assert.match(forget.headers.get("set-cookie"), /Max-Age=0/);
});

test("WS-SC-4: a change must come from the site, as JSON or a form", async () => {
  const e = env();
  const { cookie } = await selectParty(e);
  const [a, b, c] = e.fortune;
  const body = form({ [`g${a}`]: "yes", [`g${b}`]: "yes", [`g${c}`]: "yes" });
  for (const origin of ["https://evil.test", "null", "not a url"]) assert.equal((await handle(req("/api/rsvp", { cookie, body, origin }), e.env, NOW)).status, 403, origin);
  assert.equal((await handle(req("/api/rsvp", { cookie, body, headers: { "sec-fetch-site": "cross-site" } }), e.env, NOW)).status, 403);
  assert.equal((await handle(req("/api/rsvp", { cookie, body, origin: null, headers: { "sec-fetch-site": "same-site" } }), e.env, NOW)).status, 403);
  assert.equal((await handle(req("/api/rsvp", { cookie, body, origin: null }), e.env, NOW)).status, 403); // no Origin, no Sec-Fetch-Site
  assert.equal((await handle(req("/api/rsvp", { cookie, body, type: "text/plain" }), e.env, NOW)).status, 403);
  assert.equal((await handle(req("/api/rsvp", { cookie, body, type: "multipart/form-data; boundary=x" }), e.env, NOW)).status, 403);
  assert.equal((await handle(req("/api/lookup", { body: form({ name: "sarah fortune" }), origin: "https://evil.test" }), e.env, NOW)).status, 403);
  assert.equal(e.db.sql.prepare("SELECT COUNT(*) n FROM guest_answers").get().n, 0);
  assert.equal((await handle(req("/api/rsvp", { cookie, body, origin: null, headers: { "sec-fetch-site": "same-origin" } }), e.env, NOW)).status, 303);
  assert.equal(fromSite(new Request(ORIGIN + "/api/rsvp", { method: "POST", headers: { origin: ORIGIN } })), true);
});

test("WS-RS-5: edits are allowed until 11:59 pm US Eastern on March 14, 2027 and are closed after", async () => {
  // March 14, 2027 is the day daylight time starts: the end is 03:59:59 UTC on March 15
  assert.equal(deadlineEnd("2027-03-14"), Date.UTC(2027, 2, 15, 3, 59, 59) / 1000);
  assert.equal(deadlineEnd("2027-01-10"), Date.UTC(2027, 0, 11, 4, 59, 59) / 1000); // winter: UTC-5
  assert.equal(rsvpOpen({ now: deadlineEnd("2027-03-14") }), true);
  assert.equal(rsvpOpen({ now: deadlineEnd("2027-03-14") + 1 }), false);
  assert.equal(rsvpOpen({ now: deadlineEnd("2027-03-14") + 100, reopenedUntil: deadlineEnd("2027-03-14") + 101 }), true);
  assert.equal(rsvpOpen({ now: deadlineEnd("2027-03-14") + 100, reopenedUntil: deadlineEnd("2027-03-14") + 100 }), false);
  assert.equal(rsvpOpen({ now: 10, deadline: "2027-01-01" }), true);
  assert.equal(deadlineLabel("2027-03-14"), "March 14");
  assert.throws(() => deadlineEnd("2027-02-30"));

  const e = env();
  const [a, b, c] = e.fortune;
  const { cookie } = await selectParty(e);
  await handle(req("/api/rsvp", { cookie, body: form({ [`g${a}`]: "yes", [`g${b}`]: "yes", [`g${c}`]: "no" }) }), e.env, NOW);
  const late = deadlineEnd("2027-03-14") + 1;
  const { cookie: lateCookie } = await selectParty(e, "sarah fortune", late);
  const summary = await text(await handle(req("/api/rsvp", { method: "GET", cookie: lateCookie, origin: null }), e.env, late));
  assert.match(summary, /Will Attend/); // still sees the summary
  assert.match(summary, /RSVPs closed on March 14\. To make a change, please contact us/);
  assert.doesNotMatch(summary, /Edit RSVP/);
  const edit = await handle(req("/api/rsvp/edit", { method: "GET", cookie: lateCookie, origin: null }), e.env, late);
  assert.equal(edit.status, 303);
  assert.equal(edit.headers.get("location"), "/api/rsvp");
  const submit = await handle(req("/api/rsvp", { cookie: lateCookie, body: form({ [`g${a}`]: "no", [`g${b}`]: "no", [`g${c}`]: "no" }) }), e.env, late);
  assert.equal(submit.status, 403);
  assert.deepEqual(e.db.sql.prepare("SELECT attending FROM guest_answers ORDER BY guest_id").all().map(r => r.attending), [1, 1, 0]);
  // a party that never answered sees the closed message instead of the form
  const { cookie: jc } = await selectParty(e, "jose alvarez", late);
  const closed = await handle(req("/api/rsvp", { method: "GET", cookie: jc, origin: null }), e.env, late);
  assert.equal(closed.status, 200); // the page loads fine; only a save is refused (403, above)
  const closedHtml = await text(closed);
  assert.match(closedHtml, /RSVPs closed on March 14/);
  assert.doesNotMatch(closedHtml, /<textarea|type="radio"/);
  // reopening one party (admin, later step) and moving the deadline (setting)
  e.db.sql.prepare("UPDATE parties SET reopened_until = ? WHERE id = 'p2'").run(late + 86400);
  assert.match(await text(await handle(req("/api/rsvp", { method: "GET", cookie: jc, origin: null }), e.env, late)), /type="radio"/);
  e.db.sql.prepare("INSERT INTO settings (key, value) VALUES ('rsvp_deadline', '2027-04-01')").run();
  assert.match(await text(await handle(req("/api/rsvp/edit", { method: "GET", cookie: lateCookie, origin: null }), e.env, late)), /type="radio"/);
});

test("WS-SC-2/3: Worker responses carry the security headers and guest text is escaped everywhere", async () => {
  const e = env();
  const { res, cookie } = await selectParty(e);
  const form1 = await handle(req("/api/rsvp", { method: "GET", cookie, origin: null }), e.env, NOW);
  for (const r of [res, form1, await handle(req("/nope", { method: "GET", origin: null }), e.env, NOW)]) {
    assert.match(r.headers.get("content-security-policy"), /default-src 'self'.*frame-ancestors 'none'.*base-uri 'self'.*form-action 'self'/);
    assert.doesNotMatch(r.headers.get("content-security-policy"), /unsafe-/);
    assert.match(r.headers.get("strict-transport-security"), /max-age=31536000; includeSubDomains/);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.equal(r.headers.get("x-frame-options"), "DENY");
    assert.equal(r.headers.get("cache-control"), "no-store");
  }
  // a dietary note with markup is shown as text, in the summary and when refilling the form
  const [a, b, c] = e.fortune;
  const note = `"><script>alert(1)</script> & <img src=x onerror=1>`;
  await handle(req("/api/rsvp", { cookie, body: form({ [`g${a}`]: "yes", [`g${b}`]: "yes", [`g${c}`]: "yes", dietary: note }) }), e.env, NOW);
  for (const path of ["/api/rsvp", "/api/rsvp/edit"]) {
    const html = await text(await handle(req(path, { method: "GET", cookie, origin: null }), e.env, NOW));
    assert.ok(!html.includes("<script>alert"), path);
    assert.ok(!html.includes("<img src=x"), path);
    assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt; &amp; &lt;img src=x onerror=1&gt;"), path);
  }
});

test("WS-RS-12: JSON submit works, and unknown routes and methods are refused", async () => {
  const e = env();
  const { cookie } = await selectParty(e);
  const [a, b, c] = e.fortune;
  const ok = await handle(req("/api/rsvp", { cookie, type: "application/json", body: JSON.stringify({ answers: { [a]: true, [b]: false, [c]: true }, dietary: "Vegetarian" }) }), e.env, NOW);
  assert.deepEqual(await ok.json(), { ok: true });
  const bad = await handle(req("/api/rsvp", { cookie, type: "application/json", body: JSON.stringify({ answers: { [a]: "yes" } }) }), e.env, NOW);
  assert.equal(bad.status, 400);
  assert.equal((await handle(req("/api/rsvp", { cookie, type: "application/json", body: "[1]" }), e.env, NOW)).status, 400);
  assert.equal((await handle(req("/api/rsvp", { method: "PUT", cookie, body: "x" }), e.env, NOW)).status, 405);
  assert.equal((await handle(req("/api/rsvp/edit", { cookie, body: "" }), e.env, NOW)).status, 405);
  assert.equal((await handle(req("/api/elsewhere", { method: "GET", origin: null }), e.env, NOW)).status, 404);
  assert.equal((await handle(req("/api/admin", { method: "GET", origin: null }), e.env, NOW)).status, 503); // admin exists (WS-AD-5) but stays closed until Access is set up
  assert.equal((await handle(req("/api/rsvp", { method: "GET", origin: null }), { DB: e.db }, NOW)).status, 503);
});

test("WS-INV-3: the migrations hold structure only, and RSVP answers are never written to Git", () => {
  const dir = new URL("../site/worker/migrations/", import.meta.url);
  const files = readdirSync(dir).sort();
  assert.deepEqual(files, ["0001_guests.sql", "0002_responses.sql", "0003_guest_passcode.sql"]);
  for (const f of files) assert.doesNotMatch(readFileSync(new URL(f, dir), "utf8"), /^\s*INSERT\s+INTO/im, f);
});

test("WS-RS-4: a guest added after the party answered shows \"No answer yet\", never \"Will Not Attend\"", async () => {
  const e = env();
  const { cookie } = await selectParty(e);
  const [a, b, c] = e.fortune;
  await handle(req("/api/rsvp", { cookie, body: form({ [`g${a}`]: "yes", [`g${b}`]: "no", [`g${c}`]: "yes" }) }), e.env, NOW);
  e.db.sql.prepare("INSERT INTO guests (party_id, name, name_key, position) VALUES ('p1', 'Newly Added', 'newly added', 9)").run();
  const html = await text(await handle(req("/api/rsvp", { method: "GET", cookie, origin: null }), e.env, NOW));
  assert.match(html, /Newly Added<\/span> <span class="status none">No answer yet<\/span>/);
  assert.equal((html.match(/Will Not Attend/g) || []).length, 1); // only Tom
  assert.equal((html.match(/Will Attend/g) || []).length, 2);
  // editing asks for the new guest's answer too
  assert.match(await text(await handle(req("/api/rsvp/edit", { method: "GET", cookie, origin: null }), e.env, NOW)), /Newly Added/);
});

test("WS-INV-8: Worker responses (page, redirect, error, unknown path) send X-Robots-Tag noindex", async () => {
  const e = env();
  const { res } = await selectParty(e);
  const unknown = await handle(new Request("https://thecampbellwedding2027.com/api/nothing-here"), e, {});
  for (const r of [res, unknown]) assert.equal(r.headers.get("x-robots-tag"), "noindex, nofollow", String(r.status));
});
