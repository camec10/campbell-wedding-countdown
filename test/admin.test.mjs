// Tests for the admin sign-in and the Guests screen: WS-AD-1, WS-AD-2, WS-AD-5, WS-SC-1, WS-SC-3, WS-SC-4 (made-up names only).
import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "../site/worker/index.mjs";
import { parseTable, parseImport, parseParty, csvCell, guestsCsv, listParties } from "../site/worker/guests.mjs";
import { makeDb, makeAccess } from "./helpers.mjs";

const ORIGIN = "https://wedding.test";
const NOW = 1_800_000_000;

// A signed-in setup: database, Worker env, a token maker and a request helper.
async function setup() {
  const access = await makeAccess();
  const db = makeDb();
  const env = { DB: db, VISITOR_SALT: "s", ...access.env };
  const token = await access.sign();
  // Sends a request as the admin (token on by default); posts are same-origin forms.
  const call = (path, { method = "GET", data, jwt = token, origin = ORIGIN, type = "application/x-www-form-urlencoded" } = {}) =>
    handle(new Request(ORIGIN + path, { method, body: data === undefined ? undefined : new URLSearchParams(data).toString(),
      headers: { ...(data !== undefined ? { "content-type": type } : {}), ...(origin ? { origin } : {}), ...(jwt ? { "cf-access-jwt-assertion": jwt } : {}) } }), env, NOW, access.deps);
  return { access, db, env, token, call };
}
const names = db => db.sql.prepare("SELECT name FROM guests ORDER BY id").all().map(r => r.name);

test("WS-AD-1/WS-SC-1: every admin request needs a valid Access token, even one sent straight to the Worker", async () => {
  const s = await setup();
  for (const path of ["/api/admin", "/api/admin/guests", "/api/admin/guests.csv", "/api/admin/guests/import", "/api/admin/admin.js"]) {
    assert.equal((await s.call(path, { jwt: null })).status, 401, path);
  }
  assert.equal((await s.call("/api/admin/guests/add", { method: "POST", data: { names: "A B" }, jwt: null })).status, 401);
  assert.equal((await s.call("/api/admin/guests")).status, 200);
  assert.equal((await s.call("/api/admin")).status, 303);
  const bad = {
    "wrong signature": (await s.access.sign({}, {}, (await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign"])).privateKey)),
    "expired": await s.access.sign({ exp: NOW - 1 }),
    "other application": await s.access.sign({ aud: ["someone-else"] }),
    "other team": await s.access.sign({ iss: "https://evil.cloudflareaccess.com" }),
    "email not on the list": await s.access.sign({ email: "stranger@example.com" }),
    "no email (service token)": await s.access.sign({ email: undefined }),
    "unknown key id": await s.access.sign({}, { kid: "nope" }),
    "alg none": await s.access.sign({}, { alg: "none" }),
    "garbage": "a.b.c",
  };
  for (const [why, jwt] of Object.entries(bad)) assert.equal((await s.call("/api/admin/guests", { jwt })).status, 401, why);
  assert.equal((await s.call("/api/admin/guests", { jwt: await s.access.sign({ email: "ADMIN2@example.com" }) })).status, 200, "second admin, any letter case");
});

test("WS-AD-1: with the Access settings missing the admin stays closed", async () => {
  const s = await setup();
  for (const drop of ["ACCESS_TEAM_DOMAIN", "ACCESS_AUD", "ADMIN_EMAILS"]) {
    const env = { ...s.env, [drop]: "" };
    const res = await handle(new Request(ORIGIN + "/api/admin/guests", { headers: { "cf-access-jwt-assertion": s.token } }), env, NOW, s.access.deps);
    assert.equal(res.status, 503, drop);
  }
});

test("WS-SC-4: admin changes must come from the site as a form", async () => {
  const s = await setup();
  const data = { names: "Ana Test" };
  assert.equal((await s.call("/api/admin/guests/add", { method: "POST", data, origin: "https://evil.test" })).status, 403);
  assert.equal((await s.call("/api/admin/guests/add", { method: "POST", data, origin: null })).status, 403);
  assert.equal((await s.call("/api/admin/guests/add", { method: "POST", data, type: "text/plain" })).status, 403);
  assert.equal((await s.call("/api/admin/guests/add", { method: "POST", data, type: "application/json" })).status, 403);
  assert.equal(names(s.db).length, 0);
});

test("WS-AD-2: add a party (one name per line, kids included, alternate spellings), see it, and the name lookup finds it", async () => {
  const s = await setup();
  const res = await s.call("/api/admin/guests/add", { method: "POST", data: { names: "Sarah Fortune | Sally Fortune | Sarah Smith\nTom Fortune\r\nKid Fortune\n\n", note: "Table near the door" } });
  assert.equal(res.status, 303);
  assert.equal(res.headers.get("location"), "/api/admin/guests?done=added");
  const html = await (await s.call("/api/admin/guests?done=added")).text();
  assert.match(html, /Party added\./);
  assert.match(html, /Sarah Fortune \| Sally Fortune \| Sarah Smith\nTom Fortune\nKid Fortune/);
  assert.match(html, /1 party, 3 people/);
  for (const n of ["Sally Fortune", "sarah smith", "KID FORTUNE"]) {
    const r = await handle(new Request(ORIGIN + "/api/lookup", { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN }, body: JSON.stringify({ name: n }) }), s.env, NOW);
    assert.equal((await r.json()).found, true, n);
  }
});

test("WS-AD-2: a name that another party already answers to is refused, so the lookup stays unambiguous", async () => {
  const s = await setup();
  await s.call("/api/admin/guests/add", { method: "POST", data: { names: "Ana Test | Annie Test" } });
  const dup = await s.call("/api/admin/guests/add", { method: "POST", data: { names: "Bob Other | Annie Test" } });
  assert.equal(dup.status, 400);
  assert.match(await dup.text(), /already used by another party/);
  assert.equal(names(s.db).length, 1);
  assert.equal((await s.call("/api/admin/guests/add", { method: "POST", data: { names: "   \n" } })).status, 400);
  assert.equal((await s.call("/api/admin/guests/add", { method: "POST", data: { names: "Same Name\nsame  name" } })).status, 400);
});

test("WS-AD-2: editing names keeps a guest's saved answer, also when the name is changed in place; delete removes the party", async () => {
  const s = await setup();
  await s.call("/api/admin/guests/add", { method: "POST", data: { names: "Ana Test\nBen Test" } });
  const [p] = await listParties(s.db);
  const [a, b] = p.guests;
  s.db.sql.prepare("INSERT INTO guest_answers (guest_id, attending, answered_at) VALUES (?, 1, 0)").run(a.id);
  s.db.sql.prepare("INSERT INTO guest_answers (guest_id, attending, answered_at) VALUES (?, 0, 0)").run(b.id);
  const res = await s.call("/api/admin/guests/update", { method: "POST", data: { id: p.id, names: "Ana Test | Annie\nBenjamin Test\nNew Kid", note: "n" } });
  assert.equal(res.status, 303);
  const after = (await listParties(s.db))[0];
  assert.deepEqual(after.guests.map(g => [g.id, g.name, g.spellings]), [[a.id, "Ana Test", ["Annie"]], [b.id, "Benjamin Test", []], [after.guests[2].id, "New Kid", []]]);
  assert.equal(s.db.sql.prepare("SELECT attending FROM guest_answers WHERE guest_id = ?").get(b.id).attending, 0, "renamed guest keeps their answer");
  assert.equal(after.note, "n");
  assert.equal((await s.call("/api/admin/guests/update", { method: "POST", data: { id: "nope", names: "X Y" } })).status, 400);
  await s.call("/api/admin/guests/delete", { method: "POST", data: { id: p.id } });
  assert.equal((await listParties(s.db)).length, 0);
  assert.equal(s.db.sql.prepare("SELECT COUNT(*) AS n FROM guest_answers").get().n, 0);
});

test("WS-AD-2: paste or CSV import with a preview, clear row errors, and nothing saved until confirmed", async () => {
  const s = await setup();
  const rows = 'Names\nSarah Fortune, Tom Fortune,"Kid, Jr. Fortune"\nJose Alvarez | Joe Alvarez\t\tnote: friend\nnote: nothing\nSarah Fortune\n';
  const prev = await s.call("/api/admin/guests/import/preview", { method: "POST", data: { rows } });
  assert.equal(prev.status, 200);
  const html = await prev.text();
  assert.match(html, /Row<\/th>/);
  assert.match(html, /Kid, Jr\. Fortune/);
  assert.match(html, /Cannot use this row: No names in this row\./);
  assert.equal(names(s.db).length, 0, "preview saves nothing");
  const bad = await s.call("/api/admin/guests/import/confirm", { method: "POST", data: { rows } });
  assert.equal(bad.status, 400);
  assert.equal(names(s.db).length, 0, "a bad row blocks the whole import");
  // the same list as two plain rows, plus a duplicate across rows
  const dup = await s.call("/api/admin/guests/import/confirm", { method: "POST", data: { rows: "Ana Test\nAna Test" } });
  assert.equal(dup.status, 400);
  assert.match(await dup.text(), /Row 2/);
  const good = "Sarah Fortune, Tom Fortune,\"Kid, Jr. Fortune\"\nJose Alvarez | Joe Alvarez, note: friend";
  const ok = await s.call("/api/admin/guests/import/confirm", { method: "POST", data: { rows: good } });
  assert.equal(ok.status, 303);
  assert.deepEqual(names(s.db), ["Sarah Fortune", "Tom Fortune", "Kid, Jr. Fortune", "Jose Alvarez"]);
  assert.equal((await listParties(s.db))[1].note, "friend");
  assert.equal((await s.call("/api/admin/guests/import/preview", { method: "POST", data: { rows: '"unclosed' } })).status, 400);
});

test("WS-AD-2/WS-SC-3: export to CSV guards formulas and imports back unchanged", async () => {
  assert.equal(csvCell("=1+1"), "'=1+1");
  for (const c of ["+x", "-x", "@x"]) assert.equal(csvCell(c), "'" + c);
  assert.equal(csvCell('a "b", c'), '"a ""b"", c"');
  const s = await setup();
  await s.call("/api/admin/guests/add", { method: "POST", data: { names: "=cmd(A0) Fortune\n@SUM(1) Fortune | +1 spelling", note: "-note" } });
  await s.call("/api/admin/guests/add", { method: "POST", data: { names: "Ana Test" } });
  const res = await s.call("/api/admin/guests.csv");
  assert.equal(res.headers.get("content-type"), "text/csv; charset=utf-8");
  assert.match(res.headers.get("content-disposition"), /attachment/);
  const csv = await res.text();
  for (const line of csv.trim().split("\r\n")) for (const cell of parseTable(line)[0]) assert.doesNotMatch(cell, /^[=+\-@]/, cell);
  const back = parseImport(csv);
  assert.equal(back.error, undefined);
  assert.deepEqual(back.rows.map(r => r.guests.map(g => [g.name, ...g.spellings])), [[["=cmd(A0) Fortune"], ["@SUM(1) Fortune", "+1 spelling"]], [["Ana Test"]]]);
});

test("WS-SC-3: names are shown as text in admin pages and the file is served as script text", async () => {
  const s = await setup();
  await s.call("/api/admin/guests/add", { method: "POST", data: { names: "<script>x</script> Fortune", note: '"><img src=x>' } });
  const html = await (await s.call("/api/admin/guests")).text();
  assert.ok(!html.includes("<script>x"));
  assert.ok(!html.includes("<img src=x>"));
  assert.match(html, /&lt;script&gt;x&lt;\/script&gt; Fortune/);
  const js = await s.call("/api/admin/admin.js");
  assert.match(js.headers.get("content-type"), /javascript/);
  assert.match(js.headers.get("content-security-policy"), /script-src 'self'/);
  assert.equal(js.headers.get("cache-control"), "no-store");
});

test("limits: party size, name length and notes are checked", () => {
  assert.ok(parseParty(Array.from({ length: 21 }, (_, i) => `Guest Number${i}`).join("\n")).error);
  assert.ok(parseParty("x".repeat(101)).error);
  assert.ok(parseParty("Ana Test", "n".repeat(501)).error);
  assert.ok(parseParty("A | b | c | d | e | f | g").error);
  assert.equal(guestsCsv([]), "\r\n");
});
