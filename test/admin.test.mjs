// Tests for the admin sign-in, Parties and Settings screens: WS-AD-1, WS-AD-3, WS-AD-4, WS-AD-5, WS-RS-5, WS-SC-1, WS-SC-3, WS-SC-4 (made-up names only).
import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "../site/worker/index.mjs";
import { deadlineEnd } from "../site/worker/deadline.mjs";
import { cleanContact, partiesRows, loadOverview } from "../site/worker/responses.mjs";
import { makeDb, makeAccess, seedParty } from "./helpers.mjs";

const ORIGIN = "https://wedding.test";
const NOW = 1_800_000_000;
const BEFORE = Date.UTC(2027, 0, 20) / 1000;          // Jan 20, 2027
const AFTER = deadlineEnd("2027-03-15") + 3600;

// A signed-in setup with made-up parties: two signed up and one earlier guest-list row. `at` is the Worker's clock.
async function setup(at = NOW) {
  const access = await makeAccess();
  const db = makeDb();
  const env = { DB: db, VISITOR_SALT: "s", ...access.env };
  const token = await access.sign({}, {}, access.privateKey, at);
  // Sends a request as the admin (token on by default); posts are same-origin forms.
  const call = (path, { method = "GET", data, jwt = token, origin = ORIGIN, type = "application/x-www-form-urlencoded" } = {}) =>
    handle(new Request(ORIGIN + path, { method, body: data === undefined ? undefined : new URLSearchParams(data).toString(),
      headers: { ...(data !== undefined ? { "content-type": type } : {}), ...(origin ? { origin } : {}), ...(jwt ? { "cf-access-jwt-assertion": jwt } : {}) } }), env, at, access.deps);
  seedParty(db, "p1", [{ name: "Ana Test", steak: "rare", dietary: "=HYPERLINK(\"x\") no nuts" }, { name: "<i>Ben</i> Test", steak: "none" }], { email: "ana@example.com", at: at - 100 });
  seedParty(db, "p2", [{ name: "Cleo Sample", steak: "well-done" }], { email: "cleo@example.com", at: at - 50 });
  seedParty(db, "p3", [{ name: "Dan Old" }], { registered: false });
  return { access, db, env, token, call };
}

test("WS-AD-1/WS-SC-1: every admin request needs a valid Access token, even one sent straight to the Worker", async () => {
  const s = await setup();
  for (const path of ["/api/admin", "/api/admin/parties", "/api/admin/parties.xlsx", "/api/admin/settings", "/api/admin/admin.js"]) {
    assert.equal((await s.call(path, { jwt: null })).status, 401, path);
  }
  for (const path of ["/api/admin/parties/delete", "/api/admin/parties/reopen", "/api/admin/settings"]) {
    assert.equal((await s.call(path, { method: "POST", data: { id: "p1", days: "1", deadline: "2027-03-14" }, jwt: null })).status, 401, path);
  }
  assert.equal((await s.call("/api/admin/parties")).status, 200);
  const root = await s.call("/api/admin");
  assert.equal(root.status, 303);
  assert.equal(root.headers.get("location"), "/api/admin/parties");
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
  for (const [why, jwt] of Object.entries(bad)) assert.equal((await s.call("/api/admin/parties", { jwt })).status, 401, why);
  assert.equal((await s.call("/api/admin/parties", { jwt: await s.access.sign({ email: "ADMIN2@example.com" }) })).status, 200, "second admin, any letter case");
});

test("WS-AD-1: with the Access settings missing the admin stays closed", async () => {
  const s = await setup();
  for (const drop of ["ACCESS_TEAM_DOMAIN", "ACCESS_AUD", "ADMIN_EMAILS"]) {
    const env = { ...s.env, [drop]: "" };
    const res = await handle(new Request(ORIGIN + "/api/admin/parties", { headers: { "cf-access-jwt-assertion": s.token } }), env, NOW, s.access.deps);
    assert.equal(res.status, 503, drop);
  }
});

test("WS-SC-4: admin changes must come from the site as a form", async () => {
  const s = await setup();
  const data = { id: "p1" };
  assert.equal((await s.call("/api/admin/parties/delete", { method: "POST", data, origin: "https://evil.test" })).status, 403);
  assert.equal((await s.call("/api/admin/parties/delete", { method: "POST", data, origin: null })).status, 403);
  assert.equal((await s.call("/api/admin/parties/delete", { method: "POST", data, type: "text/plain" })).status, 403);
  assert.equal((await s.call("/api/admin/parties/delete", { method: "POST", data, type: "application/json" })).status, 403);
  assert.equal((await s.call("/api/admin/settings", { method: "POST", data: { deadline: "2027-04-01" }, origin: "https://evil.test" })).status, 403);
  assert.equal(s.db.sql.prepare("SELECT COUNT(*) n FROM parties").get().n, 3);
  assert.equal((await s.call("/api/admin/parties", { method: "PUT" })).status, 405);
  assert.equal((await s.call("/api/admin/guests")).status, 404, "the old Guests screen is gone");
});

test("WS-AD-2: totals count attending and not attending parties, their guests, and the shuttle; each party row shows its answers", async () => {
  const s = await setup();
  s.db.sql.exec("UPDATE parties SET attending = 1, shuttle = 'yes' WHERE id = 'p1'");
  let html = await (await s.call("/api/admin/parties")).text();
  assert.match(html, /<dt>Parties attending<\/dt><dd>2<\/dd>/);
  assert.match(html, /<dt>Parties not attending<\/dt><dd>0<\/dd>/);
  assert.match(html, /<dt>Guests attending<\/dt><dd>3<\/dd>/);
  assert.match(html, /<dt>Shuttle: yes<\/dt><dd>2<\/dd>/, "the two guests of the party that said yes");
  assert.match(html, /<dt>Shuttle: no<\/dt><dd>0<\/dd>/, "a party with no shuttle answer is not counted as no");
  assert.match(html, /<td data-label="Shuttle"><span class="tag tag-yes">Yes<\/span><\/td>/, "the shuttle answer has its own column");
  s.db.sql.exec("UPDATE parties SET shuttle = 'no' WHERE id = 'p2'");
  html = await (await s.call("/api/admin/parties")).text();
  assert.match(html, /<dt>Shuttle: no<\/dt><dd>1<\/dd>/, "the guest of the party that said no");
  s.db.sql.exec("UPDATE parties SET attending = 0, shuttle = '' WHERE id = 'p2'");
  html = await (await s.call("/api/admin/parties")).text();
  assert.match(html, /<dt>Parties attending<\/dt><dd>1<\/dd>/);
  assert.match(html, /<dt>Parties not attending<\/dt><dd>1<\/dd>/);
  assert.match(html, /<dt>Guests attending<\/dt><dd>2<\/dd>/);
  assert.match(html, /<td data-label="Attending"><span class="tag tag-no">No<\/span><\/td>/);
  assert.match(html, /<td data-label="Steak" class="no-label"><span class="hint">Party not attending<\/span><\/td>/, "a guest of a party that is not attending is marked, not left blank");
  assert.match(html, /<dt>Steak: well done<\/dt><dd>0<\/dd>/, "a not-attending party is left out of the steak counts");
});

test("WS-AD-3: totals, steak counts, per-guest steak and dietary notes, email and last change; names are text", async () => {
  const s = await setup();
  const html = await (await s.call("/api/admin/parties")).text();
  assert.match(html, /<dt>Guests<\/dt><dd>3<\/dd>/);
  assert.doesNotMatch(html, /<dt>Parties<\/dt>/, "the Parties total tile is gone");
  assert.match(html, /<dt>Steak: rare<\/dt><dd>1<\/dd>/);
  assert.match(html, /<dt>Steak: well done<\/dt><dd>1<\/dd>/);
  assert.match(html, /<dt>I won&#39;t be having steak<\/dt><dd>1<\/dd>/);
  assert.match(html, /<dt>With dietary notes<\/dt><dd>1<\/dd>/);
  assert.match(html, /<td data-label="Guest" class="g-name">Ana Test<\/td>\n<td data-label="Party">1 · Ana Test<\/td>\n<td data-label="Steak">Rare<\/td>\n<td data-label="Dietary note">=HYPERLINK\(&quot;x&quot;\) no nuts<\/td>/, "each guest has a row in the Guests table, labelled with the party number and first guest");
  assert.match(html, /<td data-label="Guests">2<\/td>/, "the Parties table counts the guests");
  assert.match(html, /&lt;i&gt;Ben&lt;\/i&gt; Test<\/td>\n<td data-label="Party">1 · Ana Test<\/td>\n<td data-label="Steak">I won&#39;t be having steak/);
  assert.ok(!html.includes("<i>Ben"));
  assert.match(html, /<td data-label="Email">ana@example\.com<\/td>/);
  assert.match(html, /<strong class="party-name">Dan Old<\/strong><br><span class="hint">Has not signed up/);
  assert.doesNotMatch(html, /data-label="Guest" class="g-name">Dan Old/, "a guest who has not signed up is not in the Guests table");
  assert.match(html, /1 row is from the earlier guest list/);
  assert.doesNotMatch(html, /No reply|nudge|Copy names/i, "no-reply tracking is gone");
  const o = await loadOverview(s.db);
  assert.deepEqual(o.parties.map(p => p.id), ["p1", "p2", "p3"], "signed-up parties first, in the order they signed up");
});

test("WS-AD-2: tapping a party filters the Guests table (script), and the page is complete without the script", async () => {
  const s = await setup();
  const html = await (await s.call("/api/admin/parties")).text();
  assert.match(html, /<tr class="party-row" data-party="p1">/);
  assert.match(html, /<tr class="guest-row" data-party="p1">/, "every guest row names its party, so the script can filter");
  assert.match(html, /<ul class="party-guests">/, "a phone shows a party's guests inside its card");
  assert.match(html, /<details class="manage"><summary>Manage<\/summary>[\s\S]*data-confirm="Delete this party and everything saved for it\?"/, "Reopen and Delete sit behind Manage, and Delete still asks first");
  assert.match(html, /id="guest-filter" role="status" hidden>/, "the Showing line is announced and hidden until a party is picked");
  assert.match(html, /<button type="button" class="guests-toggle" id="guests-toggle" aria-expanded="false" aria-controls="guest-list" hidden>Show all guests<\/button>/, "the phone's fold button exists but stays hidden without the script");
  assert.match(html, /<div class="guest-list" id="guest-list">/, "the full Guests list is in the page, not folded, without the script");
  const js = await (await s.call("/api/admin/admin.js")).text();
  assert.match(js, /Hide guests/);
  assert.match(js, /party-pick/);
  assert.match(js, /aria-pressed/);
  assert.match(js, /Showing /);
});

test("WS-LK-1, WS-LK-5: the Yes/No tags use the dark gray text and the gold tint, never the status colors", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  for (const cls of [".tag", ".tag-yes", ".tag-no"]) {
    const rule = css.match(new RegExp("^\\" + cls + " \\{([^}]*)\\}", "m"))?.[1] ?? "";
    assert.ok(rule, cls + " has a rule");
    assert.doesNotMatch(rule, /--ok|--error|#2E7D5B|#A3283C/i, cls);
  }
});

test("WS-AD-3/WS-SC-3: Excel download has a row per guest and keeps every guest text as text", async () => {
  const s = await setup();
  const res = await s.call("/api/admin/parties.xlsx");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /spreadsheetml\.sheet/);
  assert.match(res.headers.get("content-disposition"), /attachment; filename="parties\.xlsx"/);
  const bytes = new Uint8Array(await res.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 4)], [0x50, 0x4B, 3, 4], "a zip file");
  const xml = new TextDecoder().decode(bytes);
  assert.match(xml, /xl\/worksheets\/sheet1\.xml/);
  assert.doesNotMatch(xml, /<f>/, "no formula cells");
  assert.match(xml, /<t xml:space="preserve">=HYPERLINK\(&quot;x&quot;\) no nuts<\/t>/, "a guest note starting with = is a text cell");
  const rows = partiesRows((await loadOverview(s.db)).parties);
  assert.deepEqual(rows[0], ["Party", "Guest", "Attending", "Group shuttle July 12", "Steak temperature", "Dietary restrictions", "Party email", "Signed up (UTC)", "Last change (UTC)", "Reopened until (UTC)"]);
  assert.equal(rows.length, 4, "header and three guests; the earlier guest-list row is left out");
  assert.deepEqual(rows[1].slice(0, 7), [1, "Ana Test", "Yes", "", "Rare", "=HYPERLINK(\"x\") no nuts", "ana@example.com"]);
  assert.equal(partiesRows([]).length, 1);
  assert.equal((await s.call("/api/admin/parties.csv")).status, 404, "the CSV download is gone");
});

test("WS-AD-3/WS-RS-5: reopen one party for some days and close it again; only that party", async () => {
  const s = await setup(AFTER);
  assert.equal((await s.call("/api/admin/parties/reopen", { method: "POST", data: { id: "p2", days: "7" } })).status, 303);
  assert.deepEqual(s.db.sql.prepare("SELECT reopened_until AS r FROM parties ORDER BY id").all().map(r => r.r), [0, AFTER + 7 * 86400, 0]);
  assert.match(await (await s.call("/api/admin/parties?done=reopened")).text(), /Party reopened\.[\s\S]*Reopened until/);
  assert.equal((await s.call("/api/admin/parties/reopen", { method: "POST", data: { id: "p2", days: "0" } })).status, 303);
  assert.equal(s.db.sql.prepare("SELECT reopened_until AS r FROM parties WHERE id='p2'").get().r, 0);
  for (const days of ["-1", "61", "x", "1.5", ""]) assert.equal((await s.call("/api/admin/parties/reopen", { method: "POST", data: { id: "p2", days } })).status, 400, days);
  assert.equal((await s.call("/api/admin/parties/reopen", { method: "POST", data: { id: "nope", days: "3" } })).status, 400);
});

test("WS-AD-3: deleting a party removes its guests and history, and only that party", async () => {
  const s = await setup();
  s.db.sql.prepare("INSERT INTO party_history (party_id, at, snapshot) VALUES ('p1', 1, '{}')").run();
  const res = await s.call("/api/admin/parties/delete", { method: "POST", data: { id: "p1" } });
  assert.equal(res.status, 303);
  assert.match(await (await s.call("/api/admin/parties?done=deleted")).text(), /Party deleted\./);
  assert.deepEqual(s.db.sql.prepare("SELECT id FROM parties ORDER BY id").all().map(r => r.id), ["p2", "p3"]);
  assert.deepEqual(s.db.sql.prepare("SELECT name FROM guests ORDER BY id").all().map(r => r.name), ["Cleo Sample", "Dan Old"]);
  assert.equal(s.db.sql.prepare("SELECT COUNT(*) n FROM party_history").get().n, 0);
  assert.equal((await s.call("/api/admin/parties/delete", { method: "POST", data: { id: "nope" } })).status, 303, "deleting nothing is harmless");
  assert.equal(s.db.sql.prepare("SELECT COUNT(*) n FROM parties").get().n, 2);
});

test("WS-AD-4: the deadline moves for everyone, and the closed message shows the contact lines", async () => {
  const s = await setup(AFTER);
  const closedPage = async () => {
    const lookup = await handle(new Request(ORIGIN + "/api/lookup", { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN }, body: JSON.stringify({ query: "cleo sample" }) }), s.env, AFTER);
    return handle(new Request(ORIGIN + "/api/rsvp/edit", { headers: { cookie: lookup.headers.get("set-cookie").split(";")[0] } }), s.env, AFTER);
  };
  const first = await closedPage();
  assert.equal(first.status, 303, "closed: Edit sends the party back to its summary");
  const summary = await (await handle(new Request(ORIGIN + "/api/rsvp", { headers: { cookie: "__Host-rsvp=" + (await closedCookie(s)) } }), s.env, AFTER)).text();
  assert.match(summary, /RSVPs closed on March 15/);
  assert.match(summary, /you will find how on the/, "until contact lines are saved, the FAQs link stays");
  const save = await s.call("/api/admin/settings", { method: "POST", data: { deadline: "2027-03-14", contact: "Call Pat: 555-0100\n<b>Email</b> help@example.com\n\n" } });
  assert.equal(save.status, 303);
  const summary2 = await (await handle(new Request(ORIGIN + "/api/rsvp", { headers: { cookie: "__Host-rsvp=" + (await closedCookie(s)) } }), s.env, AFTER)).text();
  assert.match(summary2, /Call Pat: 555-0100<br>&lt;b&gt;Email&lt;\/b&gt; help@example\.com/);
  assert.doesNotMatch(summary2, /you will find how on the/);
  assert.match(await (await s.call("/api/admin/settings")).text(), /Call Pat: 555-0100\n&lt;b&gt;Email/);
  await s.call("/api/admin/settings", { method: "POST", data: { deadline: "2027-04-01", contact: "" } });
  assert.equal((await closedPage()).status, 200, "a later deadline opens the form again");
});
// The cookie value (without its name) for party p2 at the test clock.
async function closedCookie(s) {
  const { cookieFor } = await import("../site/worker/security.mjs");
  return (await cookieFor("s", "p2", AFTER)).split(";")[0].slice("__Host-rsvp=".length);
}

test("WS-AD-4: bad settings are refused and nothing changes", async () => {
  const s = await setup();
  for (const data of [{ deadline: "soon", contact: "" }, { deadline: "2027-02-30", contact: "" }, { deadline: "2035-01-01", contact: "" },
    { deadline: "2027-03-14", contact: "a\nb\nc\nd\ne\nf" }, { deadline: "2027-03-14", contact: "x".repeat(201) }]) {
    assert.equal((await s.call("/api/admin/settings", { method: "POST", data })).status, 400, JSON.stringify(data).slice(0, 40));
  }
  assert.equal(s.db.sql.prepare("SELECT COUNT(*) AS n FROM settings").get().n, 0);
  assert.ok(cleanContact("a\u0000b").lines[0] === "a b");
});

test("WS-AD-5: the admin script only asks before a delete, and is served as script text", async () => {
  const s = await setup();
  const js = await s.call("/api/admin/admin.js");
  assert.match(js.headers.get("content-type"), /javascript/);
  const body = await js.text();
  assert.match(body, /data-confirm/);
  assert.doesNotMatch(body, /csv-file|FileReader/);
});

test("WS-AD-12: the admin screens share one look: dark buttons, pale gold panels, soft dividers, palette colors only", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  const block = css.slice(css.indexOf("The shared admin look (WS-AD-12)"));
  assert.ok(block.length > 500, "the shared block exists");
  // one dark button for every admin button, including the wide Save and Upload ones
  assert.match(block, /\.admin-page \.button \{[^}]*padding: 8px 18px/);
  assert.match(block, /\.admin-page \.button:disabled \{[^}]*opacity/);
  // gold panels and cards, soft dividers instead of heavy dark borders
  for (const sel of [".admin-page .card", ".admin-page details.item > summary", ".admin-page main > .admin-form"]) assert.ok(block.includes(sel), sel);
  assert.doesNotMatch(block, /border(-top|-bottom)?: [2-9]px solid var\(--ink\)/, "no heavy dark borders");
  // only palette colors (WS-LK-1): ink, gold, gold tint, the error red and their transparent forms
  const colors = [...block.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g)].map(m => m[0].replace(/\s/g, "").toLowerCase());
  const allowed = new Set(["rgba(62,62,62,.15)", "rgba(62,62,62,.6)", "rgba(176,144,67,.22)", "rgba(163,40,60,.07)"]);
  for (const c of colors) assert.ok(allowed.has(c), "palette only: " + c);
  assert.doesNotMatch(block, /--ok|#2E7D5B/i, "the green is only for Will Attend");
  // every admin screen is wrapped in the shared look
  const { layout } = await import("../site/worker/layout.mjs");
  assert.match(layout({ title: "Photos", body: "", admin: true }), /<body class="admin-page">/);
  // the admin bar never leaves one item alone on a row: a grid only where the plain wrapped row would (narrowest phones, tablets)
  assert.match(css, /@media \(max-width: 369px\) \{ \.admin-bar \{ display: grid; grid-template-columns: repeat\(4, auto\)/);
  assert.match(css, /@media \(min-width: 481px\) and \(max-width: 719px\) \{ \.admin-bar \{ display: grid; grid-template-columns: repeat\(4, auto\)/);
  // a failed-email message sits on its own lines inside the table cell, never over its neighbours
  assert.match(block, /\.admin-table td \.form-error \{[^}]*display: block/);
});

test("WS-AD-2: total tiles never leave a row of one tile, at phone, tablet and desktop widths", async () => {
  const { rowLengths } = await import("../site/worker/admin-views.mjs");
  const rows = list => { const out = []; for (let i = 0; i < list.length; i += list[i]) out.push(list[i]); return out; };
  for (let n = 4; n <= 20; n++) {
    for (const [name, max, widest] of [["phone", true, 3], ["tablet", 5, 5], ["desktop", 7, 7]]) {
      const list = rowLengths(n, max);
      assert.equal(list.length, n, `${name}, ${n} tiles: one length per tile`);
      const r = rows(list);
      assert.equal(r.reduce((a, b) => a + b, 0), n, `${name}, ${n} tiles: rows add up`);
      assert.ok(r.every(len => len >= 2 && len <= widest), `${name}, ${n} tiles: rows of 2 to ${widest}, got ${r}`);
      if (max !== true) assert.ok(Math.max(...r) - Math.min(...r) <= 1, `${name}, ${n} tiles: near-equal rows, got ${r}`);
    }
  }
  assert.deepEqual(rows(rowLengths(13, true)), [2, 2, 2, 2, 2, 3], "phone: an odd count ends with one row of three");
  assert.deepEqual(rows(rowLengths(13, 7)), [7, 6], "desktop: 13 tiles are 7 and 6");
});

test("WS-AD-12: the admin tab bar does not shift between a short screen and a long one (the scrollbar room is always kept)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  assert.match(css, /html:has\(body\.admin-page\) \{ scrollbar-gutter: stable; \}/);
});

test("WS-AD-12: every shaded admin box has the Photos tab's thin outline, and Sign out shows its actions in such boxes", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8");
  const block = css.slice(css.indexOf("One outline for every shaded box in the admin"));
  assert.ok(block.length > 100, "the outline block exists");
  for (const sel of [".admin-page main > .admin-form", ".admin-page .email-preview", ".admin-page details.hint", ".admin-page .filter-note", ".admin-page .totals.tiles div", ".admin-page .admin-panel", ".admin-page .notice"]) assert.ok(block.split("{")[0].includes(sel), sel);
  assert.match(block, /\{ border: 1px solid var\(--soft\); border-radius: 3px; \}/);
  const { signOutAdminPage } = await import("../site/worker/admin-views.mjs");
  assert.equal((signOutAdminPage().match(/<section class="admin-panel">/g) ?? []).length, 2);
});
