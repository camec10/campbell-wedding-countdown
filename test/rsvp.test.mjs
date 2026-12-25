// Tests for the party sign-up: WS-RS-1 to WS-RS-8, WS-RS-17, WS-RS-12, WS-INV-6, WS-SC-2, WS-SC-3, WS-SC-4 (made-up names only).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handle } from "../site/worker/index.mjs";
import { deadlineEnd, rsvpOpen, deadlineLabel } from "../site/worker/deadline.mjs";
import { cookieFor, partyFromCookie } from "../site/worker/security.mjs";
import { maskEmail, validEmail } from "../site/worker/rsvp.mjs";
import { build } from "../site/build.mjs";
import { makeDb, seedParty } from "./helpers.mjs";

const ORIGIN = "https://wedding.test";
const NOW = Date.UTC(2027, 0, 20) / 1000; // Jan 20, 2027: before the deadline
const form = data => new URLSearchParams(data).toString();
const req = (path, { method = "POST", body, type = "application/x-www-form-urlencoded", cookie, origin = ORIGIN, headers = {} } = {}) =>
  new Request(ORIGIN + path, { method, body, headers: { ...(type && body !== undefined ? { "content-type": type } : {}), ...(origin ? { origin } : {}), ...(cookie ? { cookie } : {}), "cf-connecting-ip": "203.0.113.5", ...headers } });
const get = (path, cookie) => req(path, { method: "GET", cookie, origin: null });
const cookieOf = res => res.headers.get("set-cookie").split(";")[0];
const text = res => res.text();
const setup = () => { const db = makeDb(); return { db, env: { DB: db, VISITOR_SALT: "test-salt" } }; };
// The posted fields for a party form: guests are [{ id?, name, steak, dietary }].
const fields = (email, guests, extra = {}) => ({ email, attending: "yes", shuttle: "no", count: String(guests.length), ...Object.fromEntries(guests.flatMap((g, i) => [[`i${i}`, g.id ?? ""], [`n${i}`, g.name], [`s${i}`, g.steak ?? "medium"], [`d${i}`, g.dietary ?? ""], [`x${i}`, g.restrict ?? (g.dietary ? "yes" : "no")]])), ...extra });
const register = (e, email, guests, now = NOW) => handle(req("/api/rsvp/new", { body: form(fields(email, guests)) }), e.env, now);
const SARAH = [{ name: "Sarah Fortune", steak: "medium-rare", dietary: "No shellfish" }, { name: "Tom Fortune", steak: "well-done" }, { name: "<b>Ana</b> Fortune", steak: "well-done", dietary: "Vegetarian" }];
const count = (db, table) => db.sql.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n;

test("WS-RS-1: the static RSVP page offers Register your party and a find form for a name or email, with no script of its own", () => {
  const out = build(mkdtempSync(join(tmpdir(), "site-")));
  const html = readFileSync(join(out, "rsvp/index.html"), "utf8");
  assert.match(html, /<a class="button" href="\/api\/rsvp\/new">Register your party<\/a>/);
  assert.match(html, /<form class="rsvp-form" method="post" action="\/api\/lookup"/);
  assert.match(html, /<label for="query">Guest name or party email<\/label>/);
  assert.match(html, /<button class="button" type="submit">Find my party<\/button>/);
  assert.match(html, /aria-current="page">RSVP</);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/);
  assert.doesNotMatch(html, /rsvp\.js/);
});

test("WS-RS-2/3/8: the sign-up form has one email box, and per guest a required name, a required steak temperature and an optional dietary box, all labelled", async () => {
  const e = setup();
  const res = await handle(get("/api/rsvp/new"), e.env, NOW);
  assert.equal(res.status, 200);
  const html = await text(res);
  assert.match(html, /Registering covers the whole celebration, July 12–15, 2027/);
  assert.match(html, /<label for="email">Party email address/);
  assert.match(html, /<input id="email" name="email" type="email"[^>]* required/);
  assert.match(html, /<label for="n0">Name/);
  assert.match(html, /<label for="s0">Preferred Steak Temperature/);
  assert.match(html, /<select id="s0" name="s0">/);
  assert.doesNotMatch(html, /<select id="s0"[^>]* required/, "hidden follow-ups carry no browser required attribute (WS-RS-2); the server enforces them (WS-RS-3)");
  assert.match(html, /<label for="s0">Preferred Steak Temperature <span class="req" aria-hidden="true">\*<\/span><span class="sr-only"> \(required\)<\/span>/);
  for (const t of ["Rare", "Medium rare", "Medium", "Medium well", "Well done"]) assert.ok(html.includes(`>${t}</option>`), t);
  assert.ok(!html.includes("having steak"), "the “I won't be having steak” choice is gone");
  assert.match(html, /<legend>Any dietary restrictions\? <span class="req" aria-hidden="true">\*<\/span><span class="sr-only"> \(required\)<\/span><\/legend>/);
  assert.match(html, /<input type="radio" name="x0" value="yes"> Yes/);
  assert.match(html, /<input type="radio" name="x0" value="no"> No/);
  assert.doesNotMatch(html, /name="x0"[^>]* checked/, "a new guest starts with neither chosen");
  assert.doesNotMatch(html, /name="x0"[^>]* required/, "hidden follow-ups carry no browser required attribute");
  assert.match(html, /<label for="d0">What are they\?/);
  assert.match(html, /<button class="button small" type="submit" name="add" value="1" formnovalidate>Add another guest/);
  assert.doesNotMatch(html, /Remove/, "a single guest cannot be removed");
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc="\/(js-flag|menu)\.js")/, "the form needs no script of its own");
  assert.equal(count(e.db, "parties"), 0, "looking at the form saves nothing");
});

test("WS-RS-2/4/6: registering a party saves its guests with their own steak and dietary notes, sets the party cookie and shows the summary", async () => {
  const e = setup();
  const res = await register(e, "Sarah@Example.com", SARAH);
  assert.equal(res.status, 303);
  assert.equal(res.headers.get("location"), "/api/rsvp?saved=new");
  const full = res.headers.get("set-cookie");
  for (const part of ["__Host-rsvp=", "Path=/", "Secure", "HttpOnly", "SameSite=Lax", "Max-Age=7200"]) assert.ok(full.includes(part), part);
  const rows = e.db.sql.prepare("SELECT name, steak_temp, dietary, position FROM guests ORDER BY position").all();
  assert.deepEqual(rows.map(r => [r.name, r.steak_temp, r.dietary]), [["Sarah Fortune", "medium-rare", "No shellfish"], ["Tom Fortune", "well-done", ""], ["<b>Ana</b> Fortune", "well-done", "Vegetarian"]]);
  const p = e.db.sql.prepare("SELECT email, email_key, registered_at FROM parties").get();
  assert.deepEqual([p.email, p.email_key, p.registered_at], ["Sarah@Example.com", "sarah@example.com", NOW]);
  assert.equal(count(e.db, "party_history"), 1);
  const html = await text(await handle(get("/api/rsvp?saved=new", cookieOf(res)), e.env, NOW));
  assert.match(html, /Your RSVP Response/);
  assert.match(html, /Thank you! Your party is registered\./);
  assert.match(html, /Medium rare/);
  assert.match(html, /Dietary restrictions: No shellfish/);
  assert.match(html, /&lt;b&gt;Ana&lt;\/b&gt; Fortune/);
  assert.match(html, /Party email: S\*\*\*@Example\.com/);
  assert.ok(!html.includes("Sarah@Example.com"), "the whole address is never shown");
  assert.match(html, /href="\/api\/rsvp\/edit">Edit RSVP/);
});

test("WS-RS-2: Add another guest and Remove only redraw the form and save nothing", async () => {
  const e = setup();
  const add = await handle(req("/api/rsvp/new", { body: form(fields("a@example.com", [{ name: "One Guest", steak: "rare" }], { add: "1" })) }), e.env, NOW);
  assert.equal(add.status, 200);
  const html = await text(add);
  assert.match(html, /name="count" value="2"/);
  assert.match(html, /value="One Guest"/);
  assert.match(html, /<label for="n1">Name/);
  assert.match(html, /name="remove" value="0" formnovalidate>Remove One Guest/);
  assert.ok(!/<option value="rare" selected>/.test(html.split('id="s1"')[1] ?? ""), "the new row starts empty");
  const rm = await handle(req("/api/rsvp/new", { body: form(fields("a@example.com", [{ name: "One" }, { name: "Two" }], { remove: "0" })) }), e.env, NOW);
  const rmHtml = await text(rm);
  assert.match(rmHtml, /name="count" value="1"/);
  assert.match(rmHtml, /value="Two"/);
  assert.doesNotMatch(rmHtml, /value="One"/);
  assert.equal(count(e.db, "parties"), 0);
});

test("WS-RS-2/3: the party needs a valid email, and every guest a name and a steak temperature; limits are checked and nothing is saved on an error", async () => {
  const e = setup();
  const ok = { name: "Kid One", steak: "medium" };
  const bad = {
    "no email": [fields("", [ok]), /enter an email address/],
    "bad email": [fields("not-an-email", [ok]), /valid email address/],
    "control character in email": [fields("a\u0001b@example.com", [ok]), /valid email address/],
    "bad email 2": [fields("a@b", [ok]), /valid email address/],
    "no name": [fields("a@example.com", [{ name: "  ", steak: "rare" }]), /name for every guest/],
    "name too long": [fields("a@example.com", [{ name: "x".repeat(101), steak: "rare" }]), /100 characters/],
    "no steak": [fields("a@example.com", [{ name: "Kid One", steak: "" }]), /choose a steak temperature for Kid One/],
    "unknown steak": [fields("a@example.com", [{ name: "Kid One", steak: "burnt" }]), /one of the steak temperatures/],
    "dietary too long": [fields("a@example.com", [{ name: "Kid One", steak: "rare", dietary: "y".repeat(301) }]), /300 characters/],
    "no guests": [{ email: "a@example.com", count: "0" }, /at least one guest/],
    "too many guests": [fields("a@example.com", Array.from({ length: 11 }, (_, i) => ({ name: "G" + i }))), /at most 10 guests/],
  };
  for (const [why, [data, message]] of Object.entries(bad)) {
    const res = await handle(req("/api/rsvp/new", { body: form(data) }), e.env, NOW);
    assert.equal(res.status, 400, why);
    assert.match(await text(res), message, why);
    assert.equal(res.headers.get("set-cookie"), null, why);
  }
  assert.equal(count(e.db, "parties") + count(e.db, "guests"), 0);
  // a refused form keeps what was typed
  const refused = await text(await handle(req("/api/rsvp/new", { body: form(fields("typed@example.com", [{ name: "Kid One", steak: "rare", dietary: "y".repeat(301) }])) }), e.env, NOW));
  assert.match(refused, /value="typed@example\.com"/);
  assert.match(refused, /value="Kid One"/);
  assert.equal(validEmail("a@example.com"), true);
  assert.equal(maskEmail("jane.doe@example.com"), "j***@example.com");
});

test("WS-RS-1/7: one email belongs to one party, and the refusal does not say whose it is", async () => {
  const e = setup();
  await register(e, "sarah@example.com", SARAH);
  const second = await handle(req("/api/rsvp/new", { body: form(fields("SARAH@example.com", [{ name: "Someone Else", steak: "rare" }])) }), e.env, NOW);
  assert.equal(second.status, 400);
  const html = await text(second);
  assert.match(html, /We could not use that email address/);
  assert.ok(!html.includes("Fortune"));
  assert.equal(count(e.db, "parties"), 1);
  // two parties may share a guest name; the email tells them apart
  await register(e, "pat2@example.com", [{ name: "Sarah Fortune", steak: "rare" }]);
  assert.equal(count(e.db, "parties"), 2);
});

test("WS-RS-1/4/5: find your party by a guest's name or the party's email, then see it and edit it; a blank email keeps the one on file", async () => {
  const e = setup();
  await register(e, "sarah@example.com", SARAH);
  for (const query of ["TOM  fortune", "sarah@EXAMPLE.com"]) {
    const found = await handle(req("/api/lookup", { body: form({ query }) }), e.env, NOW);
    assert.equal(found.status, 200, query);
    assert.match(await text(found), /Select your party below or try searching again/);
    const cookie = cookieOf(found);
    const edit = await text(await handle(get("/api/rsvp/edit", cookie), e.env, NOW));
    assert.match(edit, /value="Tom Fortune"/);
    assert.match(edit, /<option value="well-done" selected>/);
    assert.match(edit, /value="No shellfish"/);
    assert.match(edit, /placeholder="s\*\*\*@example\.com \(leave blank to keep it\)"/);
    assert.ok(!edit.includes("sarah@example.com"), "the address is not put back in the form");
    assert.doesNotMatch(edit, /name="email"[^>]* required/);
  }
  const cookie = cookieOf(await handle(req("/api/lookup", { body: form({ query: "tom fortune" }) }), e.env, NOW));
  const ids = e.db.sql.prepare("SELECT id FROM guests ORDER BY position").all().map(r => String(r.id));
  const later = NOW + 600;
  // change Tom's steak, drop Ana (third), add a new guest, leave the email blank
  const res = await handle(req("/api/rsvp", { cookie, body: form(fields("", [{ id: ids[0], name: "Sarah Fortune", steak: "medium-rare", dietary: "No shellfish" }, { id: ids[1], name: "Tom Fortune", steak: "rare" }, { name: "Baby Fortune", steak: "rare" }])) }), e.env, later);
  assert.equal(res.status, 303);
  const rows = e.db.sql.prepare("SELECT id, name, steak_temp FROM guests ORDER BY position").all();
  assert.deepEqual(rows.map(r => [r.name, r.steak_temp]), [["Sarah Fortune", "medium-rare"], ["Tom Fortune", "rare"], ["Baby Fortune", "rare"]]);
  assert.deepEqual([rows[0].id, rows[1].id].map(String), [ids[0], ids[1]], "kept guests keep their rows");
  const p = e.db.sql.prepare("SELECT email, registered_at, updated_at FROM parties").get();
  assert.deepEqual([p.email, p.registered_at, p.updated_at], ["sarah@example.com", NOW, later]);
  assert.equal(count(e.db, "party_history"), 2);
  // a new email replaces the old one
  await handle(req("/api/rsvp", { cookie, body: form(fields("new@example.com", rows.map(r => ({ id: String(r.id), name: r.name, steak: r.steak_temp })))) }), e.env, later);
  assert.equal(e.db.sql.prepare("SELECT email FROM parties").get().email, "new@example.com");
  assert.equal((await (await handle(req("/api/lookup", { type: "application/json", body: JSON.stringify({ query: "sarah@example.com" }) }), e.env, later)).json()).found, false);
});

test("WS-RS-7: a party cannot read or change another party; bad cookies select nobody", async () => {
  const e = setup();
  const a = await register(e, "a@example.com", [{ name: "Ann Alpha", steak: "rare" }]);
  await register(e, "b@example.com", [{ name: "Bob Beta", steak: "medium", dietary: "Secret note" }]);
  const cookie = cookieOf(a);
  const [bobId] = e.db.sql.prepare("SELECT id FROM guests WHERE name = 'Bob Beta'").all().map(r => String(r.id));
  const [annId] = e.db.sql.prepare("SELECT id FROM guests WHERE name = 'Ann Alpha'").all().map(r => String(r.id));
  // naming another party's guest id is refused and changes nothing
  const steal = await handle(req("/api/rsvp", { cookie, body: form(fields("a@example.com", [{ id: annId, name: "Ann Alpha", steak: "rare" }, { id: bobId, name: "Hacked", steak: "rare" }])) }), e.env, NOW);
  assert.equal(steal.status, 400);
  assert.equal(e.db.sql.prepare("SELECT name FROM guests WHERE id = ?").get(Number(bobId)).name, "Bob Beta");
  // an edit that names no guest of its own can only leave the party; it cannot touch Bob's rows
  const jsonOther = await handle(req("/api/rsvp", { cookie, type: "application/json", body: JSON.stringify({ email: "a@example.com", attending: "yes", shuttle: "no", guests: [{ name: "Ann Alpha", steak: "rare" }] }) }), e.env, NOW);
  assert.equal(jsonOther.status, 200);
  assert.equal(count(e.db, "guests"), 2);
  assert.ok(!(await text(await handle(get("/api/rsvp", cookie), e.env, NOW))).includes("Bob"));
  // no cookie, a tampered cookie, an expired cookie, another secret: all send the visitor back to the start
  const value = (await cookieFor("test-salt", "p1", NOW)).split(";")[0];
  const tampered = value.replace(/^(__Host-rsvp=)[^.]+/, "$1" + Buffer.from("p2").toString("base64url"));
  const expired = (await cookieFor("test-salt", "p1", NOW - 10000)).split(";")[0];
  const other = (await cookieFor("other-salt", "p1", NOW)).split(";")[0];
  for (const c of [undefined, tampered, expired, other, "__Host-rsvp=garbage", "__Host-rsvp=a.b.c"]) {
    const r = await handle(get("/api/rsvp", c), e.env, NOW);
    assert.equal(r.status, 303, String(c));
    assert.equal(r.headers.get("location"), "/rsvp");
    assert.equal((await handle(req("/api/rsvp", { cookie: c, body: form(fields("a@example.com", [{ name: "X" }])) }), e.env, NOW)).status, 303, String(c));
  }
  assert.equal(await partyFromCookie(get("/", value), "test-salt", NOW + 10), "p1");
  assert.equal(await partyFromCookie(get("/", value), "test-salt", NOW + 8000), null);
  // "Not you? Search again" clears the cookie
  const forget = await handle(req("/api/rsvp/forget", { cookie, body: "" }), e.env, NOW);
  assert.equal(forget.status, 303);
  assert.match(forget.headers.get("set-cookie"), /Max-Age=0/);
});

test("WS-SC-4: a change must come from the site, as JSON or a form", async () => {
  const e = setup();
  const body = form(fields("a@example.com", [{ name: "Ann Alpha" }]));
  for (const [why, opts] of Object.entries({ "other origin": { origin: "https://evil.test" }, "no origin": { origin: null }, "text/plain": { type: "text/plain" }, "no type": { type: null } })) {
    assert.equal((await handle(req("/api/rsvp/new", { body, ...opts }), e.env, NOW)).status, 403, why);
    assert.equal((await handle(req("/api/lookup", { body: form({ query: "x" }), ...opts }), e.env, NOW)).status, 403, why);
  }
  assert.equal((await handle(req("/api/rsvp/new", { body, origin: null, headers: { "sec-fetch-site": "same-origin" } }), e.env, NOW)).status, 303);
  assert.equal((await handle(req("/api/rsvp/new", { body, origin: null, headers: { "sec-fetch-site": "cross-site" } }), e.env, NOW)).status, 403);
  assert.equal(count(e.db, "parties"), 1);
});

test("WS-RS-5: sign-up and edits are open until 11:59 pm US Eastern on March 15, 2027 and closed after", async () => {
  // March 14, 2027 is the day daylight time starts: the end is 03:59:59 UTC on March 15
  assert.equal(deadlineEnd("2027-03-14"), Date.UTC(2027, 2, 15, 3, 59, 59) / 1000);
  assert.equal(deadlineEnd("2027-01-10"), Date.UTC(2027, 0, 11, 4, 59, 59) / 1000); // winter: UTC-5
  assert.equal(deadlineEnd("2027-03-15"), Date.UTC(2027, 2, 16, 3, 59, 59) / 1000); // the default deadline, already in daylight time
  assert.equal(rsvpOpen({ now: deadlineEnd("2027-03-15") }), true);
  assert.equal(rsvpOpen({ now: deadlineEnd("2027-03-15") + 1 }), false);
  assert.equal(rsvpOpen({ now: deadlineEnd("2027-03-15") + 100, reopenedUntil: deadlineEnd("2027-03-15") + 101 }), true);
  assert.equal(rsvpOpen({ now: deadlineEnd("2027-03-15") + 100, reopenedUntil: deadlineEnd("2027-03-15") + 100 }), false);
  assert.equal(deadlineLabel("2027-03-15"), "March 15");
  assert.throws(() => deadlineEnd("2027-02-30"));

  const e = setup();
  const cookie = cookieOf(await register(e, "a@example.com", [{ name: "Ann Alpha", steak: "rare" }]));
  const late = deadlineEnd("2027-03-15") + 1;
  const summary = await text(await handle(get("/api/rsvp", cookie), e.env, NOW + 60));
  assert.match(summary, /Edit RSVP/);
  const lateCookie = cookieOf(await handle(req("/api/lookup", { body: form({ query: "ann alpha" }) }), e.env, late));
  const closedSummary = await text(await handle(get("/api/rsvp", lateCookie), e.env, late));
  assert.match(closedSummary, /Rare/); // still sees the summary
  assert.match(closedSummary, /RSVPs closed on March 15\. To make a change, please contact us/);
  assert.doesNotMatch(closedSummary, /Edit RSVP/);
  const edit = await handle(get("/api/rsvp/edit", lateCookie), e.env, late);
  assert.equal(edit.status, 303);
  assert.equal(edit.headers.get("location"), "/api/rsvp");
  assert.equal((await handle(req("/api/rsvp", { cookie: lateCookie, body: form(fields("a@example.com", [{ name: "Changed", steak: "rare" }])) }), e.env, late)).status, 403);
  assert.equal(e.db.sql.prepare("SELECT name FROM guests").get().name, "Ann Alpha");
  // a new party cannot sign up after the deadline
  assert.match(await text(await handle(get("/api/rsvp/new"), e.env, late)), /RSVPs closed on March 15/);
  assert.equal((await register(e, "late@example.com", [{ name: "Late Guest", steak: "rare" }], late)).status, 403);
  assert.equal(count(e.db, "parties"), 1);
  // reopening one party (admin) and moving the deadline (setting)
  e.db.sql.prepare("UPDATE parties SET reopened_until = ?").run(late + 86400);
  assert.match(await text(await handle(get("/api/rsvp/edit", lateCookie), e.env, late)), /name="n0"/);
  e.db.sql.prepare("UPDATE parties SET reopened_until = 0").run();
  e.db.sql.prepare("INSERT INTO settings (key, value) VALUES ('rsvp_deadline', '2027-04-01')").run();
  assert.match(await text(await handle(get("/api/rsvp/edit", lateCookie), e.env, late)), /name="n0"/);
  assert.equal((await register(e, "late@example.com", [{ name: "Late Guest", steak: "rare" }], late)).status, 303);
});

test("WS-SC-2/3: Worker responses carry the security headers and guest text is escaped everywhere", async () => {
  const e = setup();
  const note = `"><script>alert(1)</script> & <img src=x onerror=1>`;
  const res = await register(e, "a@example.com", [{ name: `<i>Ann</i>`, steak: "rare", dietary: note }]);
  const cookie = cookieOf(res);
  for (const r of [await handle(get("/api/rsvp", cookie), e.env, NOW), await handle(get("/api/rsvp/new"), e.env, NOW), await handle(get("/nope"), e.env, NOW)]) {
    assert.match(r.headers.get("content-security-policy"), /default-src 'self'.*frame-ancestors 'none'.*base-uri 'self'.*form-action 'self'/);
    assert.doesNotMatch(r.headers.get("content-security-policy"), /unsafe-/);
    assert.match(r.headers.get("strict-transport-security"), /max-age=31536000; includeSubDomains/);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.equal(r.headers.get("x-frame-options"), "DENY");
    assert.equal(r.headers.get("cache-control"), "no-store");
  }
  for (const path of ["/api/rsvp", "/api/rsvp/edit"]) {
    const html = await text(await handle(get(path, cookie), e.env, NOW));
    assert.ok(!html.includes("<script>alert"), path);
    assert.ok(!html.includes("<img src=x"), path);
    assert.ok(!html.includes("<i>Ann"), path);
    assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt; &amp; &lt;img src=x onerror=1&gt;"), path);
  }
});

test("WS-RS-12: JSON sign-up and edit work, and unknown routes and methods are refused", async () => {
  const e = setup();
  const json = body => req("/api/rsvp/new", { type: "application/json", body: JSON.stringify(body) });
  const res = await handle(json({ email: "j@example.com", attending: "yes", shuttle: "no", guests: [{ name: "Jay One", steak: "medium", dietary: "" }] }), e.env, NOW);
  assert.equal(res.status, 200);
  const out = await res.json();
  assert.equal(out.ok, true);
  assert.ok(res.headers.get("set-cookie"));
  const bad = await handle(json({ email: "j2@example.com", guests: [{ name: "Jay Two" }] }), e.env, NOW);
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error, "invalid");
  assert.equal((await handle(json({ email: 5, guests: "no" }), e.env, NOW)).status, 400);
  assert.equal((await handle(req("/api/rsvp", { type: "application/json", body: JSON.stringify({}) }), e.env, NOW)).status, 401);
  const closed = await handle(json({ email: "j3@example.com", guests: [{ name: "X", steak: "rare" }] }), e.env, deadlineEnd("2027-03-15") + 5);
  assert.equal(closed.status, 403);
  assert.equal((await handle(req("/api/rsvp/new", { method: "PUT", body: "" }), e.env, NOW)).status, 405);
  assert.equal((await handle(req("/api/nope", { method: "GET", origin: null }), e.env, NOW)).status, 404);
  assert.equal((await handle(get("/api/rsvp/forget"), e.env, NOW)).status, 405);
  assert.equal((await handle(req("/api/rsvp/new", { body: "" }), { DB: e.db }, NOW)).status, 503);
});

test("WS-RS-2/6: a party from the earlier guest list is found by name, is asked for an email and its steak choices, and nothing already saved for it is removed", async () => {
  const e = setup();
  const [g1, g2] = seedParty(e.db, "old1", [{ name: "Cleo Sample", steak: "" }, { name: "Dan Sample", steak: "" }], { registered: false });
  const cookie = cookieOf(await handle(req("/api/lookup", { body: form({ query: "cleo sample" }) }), e.env, NOW));
  const html = await text(await handle(get("/api/rsvp", cookie), e.env, NOW));
  assert.match(html, /Edit your RSVP/, "the form, not a summary, because it has not signed up");
  assert.match(html, /value="Cleo Sample"/);
  assert.match(html, /<input id="email"[^>]* required/);
  const res = await handle(req("/api/rsvp", { cookie, body: form(fields("cleo@example.com", [{ id: String(g1), name: "Cleo Sample", steak: "rare" }, { id: String(g2), name: "Dan Sample", steak: "medium" }])) }), e.env, NOW);
  assert.equal(res.status, 303);
  assert.equal(e.db.sql.prepare("SELECT registered_at FROM parties").get().registered_at, NOW);
  assert.equal(count(e.db, "guests"), 2, "its guests are kept");
});

test("WS-INV-3: the migrations hold structure only, and the only deletion is dropping the four old RSVP tables (0009)", () => {
  const dir = new URL("../site/worker/migrations/", import.meta.url);
  const files = readdirSync(dir).sort();
  assert.deepEqual(files, ["0001_guests.sql", "0002_responses.sql", "0003_guest_passcode.sql", "0004_party_signup.sql", "0005_photos.sql", "0007_email_log.sql", "0008_attending_shuttle.sql", "0009_drop_legacy_rsvp_tables.sql"]);
  for (const f of files) {
    const sql = readFileSync(new URL(f, dir), "utf8");
    assert.doesNotMatch(sql, /INSERT\s+INTO|DROP\s+COLUMN|DELETE\s+FROM/i, f);
    if (f !== "0009_drop_legacy_rsvp_tables.sql") assert.doesNotMatch(sql, /DROP\s+TABLE/i, f);
  }
  const drops = [...readFileSync(new URL("0009_drop_legacy_rsvp_tables.sql", dir), "utf8").matchAll(/DROP\s+TABLE\s+IF\s+EXISTS\s+(\w+)/gi)].map(m => m[1]);
  assert.deepEqual(drops, ["guest_answers", "guest_spellings", "response_history", "responses"]);
  const e = setup();
  const names = e.db.sql.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(r => r.name);
  for (const t of drops) assert.ok(!names.includes(t), `${t} is gone`);
  for (const t of ["parties", "guests", "party_history", "settings", "photos", "email_log"]) assert.ok(names.includes(t), `${t} stays`);
});

test("WS-INV-8: Worker responses (page, redirect, error, unknown path) send X-Robots-Tag noindex", async () => {
  const e = setup();
  const res = await register(e, "a@example.com", [{ name: "Ann Alpha", steak: "rare" }]);
  const unknown = await handle(new Request("https://thecampbellwedding2027.com/api/nothing-here"), e.env, NOW);
  for (const r of [res, unknown]) assert.equal(r.headers.get("x-robots-tag"), "noindex, nofollow", String(r.status));
});

test("WS-RS-17: the guest RSVP flow is centered and admin messages stay left-aligned", async () => {
  const css = (await import("node:fs")).readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.rsvp-form, \.card, \.answers, \.party-names, \.notice, \.form-error, \.dietary \{[^}]*text-align: center;/);
  assert.match(css, /main > \.notice, main > \.form-error \{ text-align: center; \}/);
  assert.match(css, /\.admin-bar ~ \.notice, \.admin-bar ~ \.form-error \{ text-align: left; \}/);
  assert.match(css, /\.rsvp-form \.hint \{ text-align: center; \}/);
  assert.doesNotMatch(css, /\.answers li \{[^}]*space-between/);
});

test("WS-RS-2/3/4/6: the party says once whether it is attending; only an attending party is asked the shuttle, steak and dietary questions", async () => {
  const e = setup();
  const html = await text(await handle(get("/api/rsvp/new"), e.env, NOW));
  assert.match(html, /<legend>Will your party be attending\?/);
  assert.match(html, /<input type="radio" name="attending" value="yes" required> Attending/);
  assert.match(html, /<input type="radio" name="attending" value="no"> Not attending/);
  assert.equal(html.split('name="attending"').length, 3, "one attending question for the party");
  assert.equal(html.split('name="shuttle" value="yes"').length, 2, "one shuttle question for the party");
  assert.match(html, /group shuttle to the villa on July 12\? <span class="req" aria-hidden="true">\*<\/span><span class="sr-only"> \(required\)/, "the shuttle question is marked required");
  assert.match(html, /class="attend-extra"/);
  // no attending answer, or an attending party with no shuttle answer, is refused
  const noAnswer = { ...fields("a@example.com", [{ name: "Kid One" }]), attending: "" };
  const noShuttle = { ...fields("a@example.com", [{ name: "Kid One" }]), shuttle: "" };
  for (const [why, data, msg] of [["no attending", noAnswer, /whether your party is attending/], ["no shuttle", noShuttle, /whether your party would like the group shuttle to the villa on July 12/]]) {
    const res = await handle(req("/api/rsvp/new", { body: form(data) }), e.env, NOW);
    assert.equal(res.status, 400, why);
    assert.match(await text(res), msg, why);
  }
  assert.equal(count(e.db, "guests"), 0);
  const redrawn = await text(await handle(req("/api/rsvp/new", { body: form(noShuttle) }), e.env, NOW));
  assert.match(redrawn, /class="choice shuttle-party needs-answer"/);
  assert.match(redrawn, /Please choose Yes or No\./, "the missed shuttle question is flagged in place");
  // "I won't be having steak" can no longer be chosen
  const noneSteak = await handle(req("/api/rsvp/new", { body: form(fields("a@example.com", [{ name: "Kid One", steak: "none" }])) }), e.env, NOW);
  assert.equal(noneSteak.status, 400);
  assert.equal(count(e.db, "guests"), 0);
  // an attending party saves everything
  const res = await handle(req("/api/rsvp/new", { body: form(fields("a@example.com", [{ name: "Ann Yes", steak: "rare", dietary: "Nuts" }, { name: "Bob Yes", steak: "medium" }], { shuttle: "yes" })) }), e.env, NOW);
  assert.equal(res.status, 303);
  const p = e.db.sql.prepare("SELECT attending, shuttle FROM parties").get();
  assert.deepEqual([p.attending, p.shuttle], [1, "yes"]);
  const sum = await text(await handle(get("/api/rsvp?saved=new", cookieOf(res)), e.env, NOW));
  assert.match(sum, /Your party is attending\./);
  assert.match(sum, /Group shuttle to the villa on July 12: Yes/);
  const edit = await text(await handle(get("/api/rsvp/edit", cookieOf(res)), e.env, NOW));
  assert.match(edit, /name="attending" value="yes" required checked/);
  assert.match(edit, /name="shuttle" value="yes" checked/);
  // a party that is not attending needs only names and email: answers sent for it are not stored
  const no = await handle(req("/api/rsvp/new", { body: form(fields("n@example.com", [{ name: "Cy No", steak: "rare", dietary: "Secret" }], { attending: "no", shuttle: "" })) }), e.env, NOW);
  assert.equal(no.status, 303);
  const row = e.db.sql.prepare("SELECT p.attending, p.shuttle, g.steak_temp, g.dietary FROM parties p JOIN guests g ON g.party_id = p.id WHERE p.email = 'n@example.com'").get();
  assert.deepEqual([row.attending, row.shuttle, row.steak_temp, row.dietary], [0, "", "", ""]);
  assert.match(await text(await handle(get("/api/rsvp?saved=new", cookieOf(no)), e.env, NOW)), /Your party is not attending\./);
});

test("WS-RS-6: a party saved before attending and shuttle existed counts as attending, with no shuttle answer yet", async () => {
  const e = setup();
  seedParty(e.db, "old", [{ name: "Old Guest", steak: "rare" }], { email: "old@example.com" });
  assert.equal(e.db.sql.prepare("SELECT attending FROM parties").get().attending, 1);
  assert.equal(e.db.sql.prepare("SELECT shuttle FROM parties").get().shuttle, "");
  const cookie = (await cookieFor("test-salt", "old", NOW)).split(";")[0];
  const sum = await text(await handle(get("/api/rsvp", cookie), e.env, NOW));
  assert.match(sum, /Rare/);
  assert.match(sum, /Your party is attending\./);
  assert.doesNotMatch(sum, /Group shuttle/);
});

test("WS-RS-6: an RSVP saved with “I won't be having steak” still shows in the summary, and the guest must pick a temperature to edit", async () => {
  const e = setup();
  seedParty(e.db, "legacy", [{ name: "Old Guest", steak: "none" }], { email: "legacy@example.com" });
  const cookie = (await cookieFor("test-salt", "legacy", NOW)).split(";")[0];
  assert.match(await text(await handle(get("/api/rsvp", cookie), e.env, NOW)), /I won&#39;t be having steak/);
  const edit = await text(await handle(get("/api/rsvp/edit", cookie), e.env, NOW));
  assert.doesNotMatch(edit, /<option value="none"/);
  assert.match(edit, /<option value="" selected>Choose…/, "the old answer is not kept in the form");
  const kept = await handle(req("/api/rsvp", { cookie, body: form(fields("", [{ id: e.db.sql.prepare("SELECT id FROM guests").get().id, name: "Old Guest", steak: "none" }])) }), e.env, NOW);
  assert.equal(kept.status, 400);
});

test("WS-RS-2/3/6: the dietary question is Yes or No; Yes needs a real note, No saves none, and a non-answer like “None” is refused or ignored", async () => {
  const e = setup();
  const post = (g, extra = {}) => handle(req("/api/rsvp/new", { body: form({ ...fields("d@example.com", [{ name: "Dee One", steak: "rare" }]), ...extra, ...g }) }), e.env, NOW);
  const unanswered = await post({}, { x0: "" });
  assert.equal(unanswered.status, 400);
  assert.match(await text(unanswered), /dietary restrictions\. Choose Yes or No/);
  for (const none of ["None", "none.", " N/A ", "NA", "No", "nope", "Nothing", "No restrictions"]) {
    const res = await post({ x0: "yes", d0: none });
    assert.equal(res.status, 400, none);
    assert.match(await text(res), /Please say what they are/);
  }
  assert.equal(count(e.db, "parties"), 0, "nothing saved for a refused answer");
  const no = await post({ x0: "no", d0: "Secret leftover text" });
  assert.equal(no.status, 303);
  assert.equal(e.db.sql.prepare("SELECT dietary FROM guests").get().dietary, "", "No saves no note");
  const e2 = setup();
  for (const [i, note] of ["No shellfish", "No nuts", "Nonna’s recipe only", "none of the dairy"].entries()) {
    const res = await handle(req("/api/rsvp/new", { body: form(fields(`k${i}@example.com`, [{ name: `Kay ${i}`, steak: "rare", dietary: note }])) }), e2.env, NOW);
    assert.equal(res.status, 303, note);
  }
  assert.deepEqual(e2.db.sql.prepare("SELECT dietary FROM guests ORDER BY id").all().map(r => r.dietary), ["No shellfish", "No nuts", "Nonna’s recipe only", "none of the dairy"]);
  const form1 = await text(await handle(get("/api/rsvp/new"), e.env, NOW));
  assert.ok(form1.includes("diet-note"));
});

test("WS-RS-4/6/AD-2: older saved “None” notes are hidden when read, never rewritten; real notes stay", async () => {
  const e = setup();
  await register(e, "o@example.com", [{ name: "Old None", steak: "rare" }, { name: "Old Nut", steak: "rare", dietary: "No shellfish" }]);
  e.db.sql.prepare("UPDATE guests SET dietary = 'None.' WHERE name = 'Old None'").run();
  const { loadOverview } = await import("../site/worker/responses.mjs");
  const o = await loadOverview(e.env.DB);
  assert.equal(o.totals.withDietary, 1);
  assert.deepEqual(o.parties[0].guests.map(g => g.dietary), ["", "No shellfish"]);
  assert.equal(e.db.sql.prepare("SELECT dietary FROM guests WHERE name = 'Old None'").get().dietary, "None.", "the saved row is untouched");
  const cookie = (await register(e, "p@example.com", [{ name: "P One", steak: "rare" }])).headers.get("set-cookie").split(";")[0];
  e.db.sql.prepare("UPDATE guests SET dietary = 'N/A' WHERE name = 'P One'").run();
  const page = await text(await handle(get("/api/rsvp/edit", cookie), e.env, NOW));
  assert.match(page, /name="x0" value="no" checked/);
  e.db.sql.prepare("UPDATE guests SET dietary = 'Vegan' WHERE name = 'P One'").run();
  const page2 = await text(await handle(get("/api/rsvp/edit", cookie), e.env, NOW));
  assert.match(page2, /name="x0" value="yes" checked/);
  assert.match(page2, /value="Vegan"/);
});
