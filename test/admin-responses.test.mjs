// Tests for the admin Responses and Settings screens: WS-AD-3, WS-AD-4, WS-AD-5, WS-RS-5, WS-SC-3, WS-SC-4 (made-up names only).
import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "../site/worker/index.mjs";
import { deadlineEnd } from "../site/worker/deadline.mjs";
import { nudgeWindow, cleanContact, responsesCsv, loadOverview } from "../site/worker/responses.mjs";
import { makeDb, makeAccess } from "./helpers.mjs";

const ORIGIN = "https://wedding.test";
const BEFORE = Date.UTC(2027, 0, 20) / 1000;          // Jan 20, 2027
const NEAR = deadlineEnd("2027-03-14") - 86400;        // the day before the deadline
const AFTER = deadlineEnd("2027-03-14") + 3600;

// A signed-in setup with two made-up parties: one answered, one not. `at` is the Worker's clock.
async function setup(at = BEFORE) {
  const access = await makeAccess();
  const db = makeDb();
  const env = { DB: db, VISITOR_SALT: "s", ...access.env };
  const jwt = await access.sign({}, {}, access.privateKey, at);
  let now = at;
  const call = (path, { method = "GET", data, type = "application/x-www-form-urlencoded" } = {}) =>
    handle(new Request(ORIGIN + path, { method, body: data === undefined ? undefined : new URLSearchParams(data).toString(),
      headers: { ...(data !== undefined ? { "content-type": type, origin: ORIGIN } : {}), "cf-access-jwt-assertion": jwt } }), env, now, access.deps);
  const add = (id, names) => { db.sql.prepare("INSERT INTO parties (id, created_at) VALUES (?, 0)").run(id);
    return names.map((n, i) => Number(db.sql.prepare("INSERT INTO guests (party_id, name, name_key, position) VALUES (?, ?, ?, ?)").run(id, n, n.toLowerCase(), i).lastInsertRowid)); };
  const [a1, a2] = add("p1", ["Ana Test", "<i>Ben</i> Test"]);
  add("p2", ["Cleo Sample", "Dan Sample"]);
  db.sql.prepare("INSERT INTO guest_answers VALUES (?, 1, ?)").run(a1, at);
  db.sql.prepare("INSERT INTO guest_answers VALUES (?, 0, ?)").run(a2, at);
  db.sql.prepare("INSERT INTO responses VALUES ('p1', '=HYPERLINK(\"x\") no nuts', ?, ?)").run(at, at);
  return { call, db, env, access, setNow: t => { now = t; }, mint: t => access.sign({}, {}, access.privateKey, t) };
}

test("WS-AD-3: totals, per-guest answers, dietary text and last change; names are text", async () => {
  const s = await setup();
  const html = await (await s.call("/api/admin/responses")).text();
  assert.match(html, /<dt>Attending<\/dt><dd>1<\/dd>/);
  assert.match(html, /<dt>Not attending<\/dt><dd>1<\/dd>/);
  assert.match(html, /<dt>No reply<\/dt><dd>2<\/dd>/);
  assert.match(html, /Parties replied<\/dt><dd>1 of 2/);
  assert.match(html, /Ana Test: <span class="status yes">Attending/);
  assert.match(html, /&lt;i&gt;Ben&lt;\/i&gt; Test: <span class="status no">Not attending/);
  assert.ok(!html.includes("<i>Ben"));
  assert.match(html, /Jan 19, 7:00 PM ET/);
  assert.match(html, /no nuts/);
  assert.doesNotMatch(html, /class="nudge"/, "no highlight far from the deadline");
});

test("WS-AD-3: filter to parties that have not replied", async () => {
  const s = await setup();
  const html = await (await s.call("/api/admin/responses?filter=noreply")).text();
  assert.match(html, /Cleo Sample/);
  assert.doesNotMatch(html, /Ana Test/);
  assert.match(html, /<textarea id="nudge-names"[^>]*>Cleo Sample, Dan Sample<\/textarea>/);
});

test("WS-AD-3: from two days before the deadline the unreplied parties are highlighted with a copyable names list", async () => {
  const d = "2027-03-14";
  assert.equal(nudgeWindow(deadlineEnd(d) - 4 * 86400, d), false);
  assert.equal(nudgeWindow(deadlineEnd(d) - 2 * 86400, d), true);
  assert.equal(nudgeWindow(deadlineEnd(d), d), true);
  assert.equal(nudgeWindow(deadlineEnd(d) + 1, d), false);
  const s = await setup(NEAR);
  const html = await (await s.call("/api/admin/responses")).text();
  assert.match(html, /<tr class="nudge">/);
  assert.match(html, /1 party has not replied, and the deadline is close/);
  assert.match(html, /<textarea id="nudge-names"[^>]*>Cleo Sample, Dan Sample<\/textarea>/);
  assert.match(html, /data-copy="nudge-names" hidden/);
  assert.match(await (await s.call("/api/admin/admin.js")).text(), /data-copy/);
});

test("WS-AD-3/WS-SC-3: CSV download guards formulas", async () => {
  const s = await setup();
  const res = await s.call("/api/admin/responses.csv");
  assert.match(res.headers.get("content-disposition"), /responses\.csv/);
  const csv = await res.text();
  assert.match(csv, /^Party,Guest,Answer,/);
  assert.match(csv, /Ana Test,Attending,"'=HYPERLINK\(""x""\) no nuts"/);
  assert.match(csv, /Cleo Sample,No reply/);
  for (const line of csv.trim().split("\r\n").slice(1)) assert.doesNotMatch(line.split(",")[1], /^[=+\-@]/);
  assert.equal(responsesCsv([]).trim().split("\r\n").length, 1);
});

test("WS-AD-3/WS-RS-5: reopen one party for some days and close it again; only that party", async () => {
  const s = await setup(AFTER);
  assert.equal((await s.call("/api/admin/responses/reopen", { method: "POST", data: { id: "p2", days: "7" } })).status, 303);
  const open = s.db.sql.prepare("SELECT id, reopened_until AS r FROM parties ORDER BY id").all();
  assert.deepEqual(open.map(r => r.r), [0, AFTER + 7 * 86400]);
  assert.match(await (await s.call("/api/admin/responses?done=reopened")).text(), /Party reopened\.[\s\S]*Reopened until/);
  assert.equal((await s.call("/api/admin/responses/reopen", { method: "POST", data: { id: "p2", days: "0" } })).status, 303);
  assert.equal(s.db.sql.prepare("SELECT reopened_until AS r FROM parties WHERE id='p2'").get().r, 0);
  for (const days of ["-1", "61", "x", "1.5", ""]) assert.equal((await s.call("/api/admin/responses/reopen", { method: "POST", data: { id: "p2", days } })).status, 400, days);
  assert.equal((await s.call("/api/admin/responses/reopen", { method: "POST", data: { id: "nope", days: "3" } })).status, 400);
});

test("WS-AD-4: the deadline moves for everyone, and the closed message shows the contact lines", async () => {
  const s = await setup(AFTER);
  const rsvpGet = async () => {
    const lookup = await handle(new Request(ORIGIN + "/api/lookup", { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN }, body: JSON.stringify({ name: "cleo sample" }) }), s.env, AFTER);
    // lookup sets the party cookie; the guest does not need to be listed by name_key case here because the helper lower-cases it
    return handle(new Request(ORIGIN + "/api/rsvp", { headers: { cookie: lookup.headers.get("set-cookie").split(";")[0] } }), s.env, AFTER);
  };
  const closed = await (await rsvpGet()).text();
  assert.match(closed, /RSVPs closed on March 14/);
  assert.match(closed, /you will find how on the/, "until contact lines are saved, the FAQs link stays");
  const save = await s.call("/api/admin/settings", { method: "POST", data: { deadline: "2027-03-14", contact: "Call Pat: 555-0100\n<b>Email</b> help@example.com\n\n" } });
  assert.equal(save.status, 303);
  const closed2 = await (await rsvpGet()).text();
  assert.match(closed2, /Call Pat: 555-0100<br>&lt;b&gt;Email&lt;\/b&gt; help@example\.com/);
  assert.doesNotMatch(closed2, /you will find how on the/);
  assert.match(await (await s.call("/api/admin/settings")).text(), /Call Pat: 555-0100\n&lt;b&gt;Email/);
  await s.call("/api/admin/settings", { method: "POST", data: { deadline: "2027-04-01", contact: "" } });
  const reopened = await (await rsvpGet()).text();
  assert.match(reopened, /name="g\d+"/, "a later deadline opens the form again");
});

test("WS-AD-4: bad settings are refused and nothing changes", async () => {
  const s = await setup();
  for (const data of [{ deadline: "soon", contact: "" }, { deadline: "2027-02-30", contact: "" }, { deadline: "2035-01-01", contact: "" },
    { deadline: "2027-03-14", contact: "a\nb\nc\nd\ne\nf" }, { deadline: "2027-03-14", contact: "x".repeat(201) }]) {
    assert.equal((await s.call("/api/admin/settings", { method: "POST", data })).status, 400, JSON.stringify(data).slice(0, 40));
  }
  assert.equal(s.db.sql.prepare("SELECT COUNT(*) AS n FROM settings").get().n, 0);
  assert.ok(cleanContact("a\u0000b").lines[0] === "a b");
});

test("WS-AD-5/WS-SC-1/WS-SC-4: responses and settings need sign-in and a same-site form", async () => {
  const s = await setup();
  for (const path of ["/api/admin/responses", "/api/admin/responses.csv", "/api/admin/settings"]) {
    const res = await handle(new Request(ORIGIN + path), s.env, BEFORE, s.access.deps);
    assert.equal(res.status, 401, path);
  }
  for (const path of ["/api/admin/responses/reopen", "/api/admin/settings"]) {
    const res = await handle(new Request(ORIGIN + path, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://evil.test", "cf-access-jwt-assertion": await s.mint(BEFORE) }, body: "id=p2&days=7&deadline=2027-04-01" }), s.env, BEFORE, s.access.deps);
    assert.equal(res.status, 403, path);
  }
  assert.equal(s.db.sql.prepare("SELECT reopened_until AS r FROM parties WHERE id='p2'").get().r, 0);
  assert.equal((await loadOverview(s.db)).totals.people, 4);
});
