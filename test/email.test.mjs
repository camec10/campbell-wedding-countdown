import { readFileSync } from "node:fs";
// Tests for the RSVP emails: WS-RS-9, WS-RS-10, WS-RS-13 to WS-RS-16, WS-AD-10, WS-SC-6 (made-up names and addresses only; nothing is ever sent).
import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "../site/worker/index.mjs";
import { sendMail, describeChange, addressKey, FROM, MAIL_DOMAIN, LIMITS, SUBJECTS } from "../site/worker/email.mjs";
import { makeDb, makeAccess } from "./helpers.mjs";

const ORIGIN = "https://wedding.test";
const NOW = Date.UTC(2027, 0, 20) / 1000;
const form = d => new URLSearchParams(d).toString();
const post = (path, data, extra = {}) => new Request(ORIGIN + path, { method: "POST", body: form(data), headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, "cf-connecting-ip": "203.0.113.9", ...extra } });
const fields = (email, guests) => ({ email, attending: "yes", shuttle: "no", count: String(guests.length), ...Object.fromEntries(guests.flatMap((g, i) => [[`i${i}`, g.id ?? ""], [`n${i}`, g.name], [`s${i}`, g.steak ?? "medium"], [`d${i}`, g.dietary ?? ""], [`x${i}`, g.dietary ? "yes" : "no"]])) });
// A Worker with a fake sender that keeps every message it is asked to send (nothing leaves the test).
function setup({ fail = false, key = "re_test", notify = "couple1@example.com\ncouple2@example.com" } = {}) {
  const db = makeDb();
  const sent = [];
  const deps = { sendEmail: async m => { sent.push(m); return fail ? { ok: false, detail: "http_500" } : { ok: true }; } };
  const env = { DB: db, VISITOR_SALT: "s", ...(key ? { RESEND_API_KEY: key } : {}) };
  if (notify) db.sql.prepare("INSERT INTO settings (key, value) VALUES ('email_notify', ?)").run(notify);
  const register = (email, guests, now = NOW) => handle(post("/api/rsvp/new", fields(email, guests)), env, now, deps);
  return { db, sent, deps, env, register };
}
const ANA = [{ name: "Ana Test", steak: "rare", dietary: "SECRET-NUT-ALLERGY" }, { name: "Ben Test", steak: "medium" }];
const logRows = db => db.sql.prepare("SELECT kind, status, detail FROM email_log ORDER BY at, rowid").all();

test("WS-RS-13: a new sign-up emails the party a confirmation with the guests and steak choices, never the dietary text", async () => {
  const s = setup();
  const res = await s.register("ana@example.com", ANA);
  assert.equal(res.status, 303);
  const m = s.sent.find(x => x.to === "ana@example.com");
  assert.ok(m, "the party gets a message");
  assert.equal(m.subject, SUBJECTS.new);
  assert.equal(SUBJECTS.new, "Your RSVP for The Campbell Wedding");
  assert.ok(FROM.startsWith("The Campbell Wedding <"), "sent as The Campbell Wedding");
  assert.match(m.html, />The Campbell Wedding</);
  assert.match(m.text, /Ana Test: Rare \(Dietary note saved\)/);
  assert.match(m.text, /Ben Test: Medium/);
  assert.match(m.text, /ignore this email/);
  assert.match(m.text, /https:\/\/wedding\.test\/rsvp/);
  assert.match(m.text, /March 15, 2027/);
  for (const part of [m.text, m.html]) assert.ok(!part.includes("SECRET-NUT-ALLERGY"), "dietary text stays out");
  assert.match(m.html, /<html lang="en">/);
  assert.match(m.html, /Ana Test/);
});

test("WS-RS-13: an edit that changes something emails the party again; an edit that changes nothing sends nothing", async () => {
  const s = setup();
  await s.register("ana@example.com", ANA);
  s.sent.length = 0;
  const party = s.db.sql.prepare("SELECT id FROM parties").get().id;
  const guests = s.db.sql.prepare("SELECT id FROM guests ORDER BY position").all();
  const cookie = (await import("../site/worker/security.mjs")).cookieFor;
  const c = (await cookie("s", party, NOW)).split(";")[0];
  const edit = (data, now) => handle(post("/api/rsvp", data, { cookie: c }), s.env, now, s.deps);
  await edit(fields("", [{ id: guests[0].id, name: "Ana Test", steak: "rare", dietary: "SECRET-NUT-ALLERGY" }, { id: guests[1].id, name: "Ben Test", steak: "medium" }]), NOW + 5000);
  assert.equal(s.sent.length, 0, "no change, no email");
  await edit(fields("", [{ id: guests[0].id, name: "Ana Test", steak: "well-done", dietary: "SECRET-NUT-ALLERGY" }, { id: guests[1].id, name: "Ben Test", steak: "medium" }]), NOW + 6000);
  const mine = s.sent.filter(x => x.to === "ana@example.com");
  assert.equal(mine.length, 1);
  assert.equal(mine[0].subject, SUBJECTS.changed);
  assert.match(mine[0].text, /Ana Test: Well done/);
});

test("WS-RS-10: the couple get a notice with names and what changed, no dietary text and no guest email; a burst sends one", async () => {
  const s = setup();
  await s.register("ana@example.com", ANA);
  const first = s.sent.filter(x => x.to.startsWith("couple"));
  assert.equal(first.length, 2, "one notice to each notice address");
  assert.equal(first[0].subject, "RSVP: Ana Test and Ben Test accepted");
  assert.match(first[0].text, /^A Party has responded\. Please see the guests below:\n• Ana Test: accepted\n• Ben Test: accepted\n\nSee every response: /);
  assert.doesNotMatch(first[0].text, /A party of|signed up/, "no party-count line in the notice");
  assert.match(first[0].text, /Ana Test/);
  assert.match(first[0].text, /https:\/\/wedding\.test\/api\/admin\/parties/);
  const party = s.db.sql.prepare("SELECT id FROM parties").get().id;
  const guests = s.db.sql.prepare("SELECT id FROM guests ORDER BY position").all();
  const c = (await (await import("../site/worker/security.mjs")).cookieFor("s", party, NOW)).split(";")[0];
  const edit = (steak, now) => handle(post("/api/rsvp", fields("", [{ id: guests[0].id, name: "Ana Test", steak, dietary: "NEW-NOTE" }, { id: guests[1].id, name: "Ben Test", steak: "medium" }]), { cookie: c }), s.env, now, s.deps);
  await edit("medium", NOW + 60);          // within 10 minutes of the sign-up: no second notice
  assert.equal(s.sent.filter(x => x.to.startsWith("couple")).length, 2);
  await edit("rare", NOW + 700);           // later: a notice that says what changed
  const later = s.sent.filter(x => x.to.startsWith("couple")).slice(2);
  assert.equal(later.length, 2);
  assert.equal(later[0].subject, "RSVP changed: Ana Test and Ben Test accepted");
  assert.match(later[0].text, /Ana Test: steak Medium → Rare/);
  for (const m of s.sent.filter(x => x.to.startsWith("couple"))) for (const part of [m.text, m.html]) {
    assert.ok(!/SECRET-NUT-ALLERGY|NEW-NOTE/.test(part), "no dietary text");
    assert.ok(!part.includes("ana@example.com"), "no guest email address");
  }
  assert.ok(logRows(s.db).some(r => r.status === "skipped_burst"));
  assert.deepEqual(describeChange({ email: "a@example.com", guests: [{ id: 1, name: "A", steak: "rare", dietary: "" }] }, { email: "b@example.com", guests: [] }), ["Removed A", "Party email changed"]);
  assert.deepEqual(describeChange({ email: "a@example.com", guests: [{ id: 1, name: "A", steak: "rare", dietary: "x" }] }, { email: "a@example.com", guests: [{ id: 1, name: "A", steak: "rare", dietary: "y" }] }), ["A: dietary note changed"]);
});

test("WS-RS-9/16: if sending fails the sign-up is still saved, the admin sees the failure and can send it again", async () => {
  const s = setup({ fail: true });
  const res = await s.register("ana@example.com", ANA);
  assert.equal(res.status, 303, "still a success for the guest");
  assert.equal(s.db.sql.prepare("SELECT COUNT(*) n FROM parties").get().n, 1);
  assert.ok(logRows(s.db).some(r => r.kind === "party" && r.status === "failed" && r.detail === "http_500"));
  const crash = setup();
  crash.deps.sendEmail = async () => { throw new Error("boom"); };
  assert.equal((await crash.register("cleo@example.com", [{ name: "Cleo Test" }])).status, 303, "even a thrown error does not undo the sign-up");
  assert.equal(crash.db.sql.prepare("SELECT COUNT(*) n FROM parties").get().n, 1);

  const access = await makeAccess();
  const env = { ...s.env, ...access.env };
  const token = await access.sign({}, {}, access.privateKey, NOW);
  const call = (path, data) => handle(new Request(ORIGIN + path, { method: data ? "POST" : "GET", body: data ? form(data) : undefined, headers: { ...(data ? { "content-type": "application/x-www-form-urlencoded" } : {}), origin: ORIGIN, "cf-access-jwt-assertion": token } }), env, NOW, { ...access.deps, sendEmail: async m => { s.sent.push(m); return { ok: true }; } });
  const html = await (await call("/api/admin/parties")).text();
  assert.match(html, /Confirmation email failed/);
  assert.match(html, /Send it again/);
  const id = s.db.sql.prepare("SELECT id FROM parties").get().id;
  s.sent.length = 0;
  const r = await call("/api/admin/parties/resend", { id });
  assert.equal(r.status, 303);
  assert.equal(s.sent.filter(x => x.to === "ana@example.com").length, 1);
  assert.match(await (await call("/api/admin/parties")).text(), /Confirmation emailed/);
});

test("WS-RS-15: with no email key nothing is sent or logged; limits stop a form being used to flood one address or the whole day", async () => {
  const off = setup({ key: null });
  delete off.deps.sendEmail; // the real sender is not reachable in a test; with no key it is never called
  assert.equal((await off.register("ana@example.com", ANA)).status, 303);
  assert.equal(logRows(off.db).length, 0);

  const s = setup({ notify: "" });
  for (let i = 0; i < 5; i++) await s.register(`p${i}@example.com`, [{ name: `Guest ${i}` }], NOW + i);
  // One address that already got its share today gets no more, whichever party names it.
  const flood = setup({ notify: "" });
  const key = await addressKey("s", "victim@example.com");
  for (let i = 0; i < LIMITS.addressDay; i++) flood.db.sql.prepare("INSERT INTO email_log (id, at, kind, party_id, to_key, status) VALUES (?, ?, 'party', ?, ?, 'sent')").run(`v${i}`, NOW - 100, `other${i}`, key);
  await flood.register("victim@example.com", [{ name: "Vic Tim" }]);
  assert.equal(flood.sent.length, 0);
  assert.ok(logRows(flood.db).some(r => r.detail === "limit_address"));
  // Per-party: five confirmations a day.
  const one = setup({ notify: "" });
  await one.register("ana@example.com", [{ name: "Ana" }]);
  const party = one.db.sql.prepare("SELECT id FROM parties").get().id;
  const gid = one.db.sql.prepare("SELECT id FROM guests").get().id;
  const c = (await (await import("../site/worker/security.mjs")).cookieFor("s", party, NOW)).split(";")[0];
  for (let i = 0; i < 8; i++) await handle(post("/api/rsvp", fields("", [{ id: gid, name: `Ana ${i}`, steak: "rare" }]), { cookie: c }), one.env, NOW + 10 + i, one.deps);
  const rows = logRows(one.db);
  assert.equal(rows.filter(r => r.status === "sent").length, LIMITS.partyDay);
  assert.ok(rows.some(r => r.detail === "limit_party"));
  // Daily cap across everything.
  const day = setup({ notify: "" });
  for (let i = 0; i < LIMITS.day; i++) day.db.sql.prepare("INSERT INTO email_log (id, at, kind, status) VALUES (?, ?, 'party', 'sent')").run(`x${i}`, NOW - 100);
  await day.register("late@example.com", [{ name: "Late Guest" }]);
  assert.equal(day.sent.length, 0);
  assert.ok(logRows(day.db).some(r => r.detail === "limit_day"));
});

test("WS-SC-6: header fields are one clean address, subjects are fixed text, and guest names cannot add recipients or links", async () => {
  const s = setup({ notify: "" });
  const evil = await s.register("a@example.com\r\nbcc: victim@example.com", [{ name: "X" }]);
  assert.equal(evil.status, 400, "an email with a line break or two addresses is refused");
  assert.equal(s.sent.length, 0);
  const two = await s.register("a@example.com, b@example.com", [{ name: "X" }]);
  assert.equal(two.status, 400);
  await s.register("ok@example.com", [{ name: "Sue\r\nBcc: victim@example.com http://phish.example/x", steak: "rare" }]);
  const m = s.sent[0];
  assert.deepEqual(Object.keys(m).sort(), ["html", "id", "replyTo", "subject", "text", "to"].sort());
  assert.equal(m.to, "ok@example.com");
  assert.equal(m.subject, SUBJECTS.new, "the subject never holds guest text");
  assert.ok(!/http:\/\//.test(m.text), "no web address from a name");
  assert.ok(!m.text.split("\n").some(l => /^Bcc:/i.test(l)), "a name cannot start a new line");
});

test("WS-SC-6: the Resend call goes to its own address with a bearer key and one recipient, from the sending subdomain", async () => {
  const real = globalThis.fetch;
  let seen;
  globalThis.fetch = async (url, init) => { seen = { url, init }; return new Response("{}", { status: 422 }); };
  try {
    const r = await sendMail({ RESEND_API_KEY: "re_x" }, { id: "abc", to: "g@example.com", subject: "S", text: "T", html: "<p>T</p>", replyTo: "r@example.com" });
    assert.deepEqual(r, { ok: false, detail: "http_422" });
  } finally { globalThis.fetch = real; }
  assert.equal(seen.url, "https://api.resend.com/emails");
  assert.equal(seen.init.headers.authorization, "Bearer re_x");
  assert.equal(seen.init.headers["idempotency-key"], "abc");
  const body = JSON.parse(seen.init.body);
  assert.deepEqual(body.to, ["g@example.com"]);
  assert.equal(body.reply_to, "r@example.com");
  assert.equal(body.from, FROM);
  assert.ok(FROM.endsWith(`@${MAIL_DOMAIN}>`));
  assert.ok(!("cc" in body) && !("bcc" in body));
});

test("WS-AD-10/WS-RS-14: the Emails screen needs the admin sign-in, saves addresses and wording, and the confirmation uses it", async () => {
  const s = setup({ notify: "" });
  const access = await makeAccess();
  const env = { ...s.env, ...access.env };
  const token = await access.sign({}, {}, access.privateKey, NOW);
  const call = (path, data, jwt = token) => handle(new Request(ORIGIN + path, { method: data ? "POST" : "GET", body: data ? form(data) : undefined, headers: { ...(data ? { "content-type": "application/x-www-form-urlencoded" } : {}), origin: ORIGIN, ...(jwt ? { "cf-access-jwt-assertion": jwt } : {}) } }), env, NOW, { ...access.deps, ...s.deps });
  assert.equal((await call("/api/admin/emails", null, null)).status, 401);
  assert.equal((await call("/api/admin/emails", { notify: "x@example.com" }, null)).status, 401);
  const page = await (await call("/api/admin/emails")).text();
  assert.match(page, /Sending is switched on/);
  assert.match(page, /Alex Sample/);
  assert.ok(!page.includes("re_test"), "the key is never shown");
  assert.match(page, /<textarea id="intro"[^>]*>Thank you for registering your party/, "each wording box starts filled with the standard wording");
  assert.match(page, /name="reset" value="signoff"/, "each box has a Reset to standard button");
  assert.match(page, /<\/textarea><span class="wording-foot">.*?name="reset" value="intro"/, "the Reset button sits right under its own box");
  assert.match(readFileSync(new URL("../site/src/style.css", import.meta.url), "utf8"), /@media \(min-width: 720px\) \{[\s\S]*?\.wording-foot \.button \{ margin-left: auto/, "and, on a wide screen only, is pushed to the box's right edge");
  const edited = await (await call("/api/admin/emails", { notify: "", reply_to: "", intro: "My own", closing: "", signoff: "", reset: "intro" })).text();
  assert.match(edited, /<textarea id="intro"[^>]*>Thank you for registering/, "Reset puts the standard wording back in the box");
  assert.equal(s.db.sql.prepare("SELECT COUNT(*) n FROM settings WHERE key LIKE 'email_%'").get().n, 0, "Reset alone saves nothing");

  assert.equal((await call("/api/admin/emails", { notify: "not-an-address", reply_to: "", intro: "", closing: "", signoff: "" })).status, 400);
  assert.equal((await call("/api/admin/emails", { notify: "a@example.com\nb@example.com\nc@example.com\nd@example.com\ne@example.com", reply_to: "", intro: "", closing: "", signoff: "" })).status, 400);
  assert.equal((await call("/api/admin/emails", { notify: "", reply_to: "a@example.com, b@example.com", intro: "", closing: "", signoff: "" })).status, 400);
  assert.equal((await call("/api/admin/emails", { notify: "", reply_to: "", intro: "x".repeat(1001), closing: "", signoff: "" })).status, 400);
  assert.equal(s.db.sql.prepare("SELECT COUNT(*) n FROM settings WHERE key LIKE 'email_%'").get().n, 0, "refused saves change nothing");

  const ok = await call("/api/admin/emails", { notify: "Couple@Example.com\ncouple@example.com", reply_to: "reply@example.com", intro: "Hello <b>friends</b>!", closing: "Change it by {{deadline}} at {{link}}", signoff: "Jenna & Cameron" });
  assert.equal(ok.status, 303);
  await s.register("ana@example.com", [{ name: "Ana Test", steak: "rare" }]);
  const m = s.sent.find(x => x.to === "ana@example.com");
  assert.match(m.text, /^Hello <b>friends<\/b>!/);
  assert.match(m.html, /Hello &lt;b&gt;friends&lt;\/b&gt;!/, "wording is shown as text, never as HTML");
  assert.match(m.text, /Change it by March 15, 2027 at https:\/\/wedding\.test\/rsvp/);
  assert.equal(m.replyTo, "reply@example.com");
  assert.equal(s.sent.filter(x => x.to === "couple@example.com").length, 1, "duplicate addresses are saved once");

  const { DEFAULT_WORDING } = await import("../site/worker/email.mjs");
  await call("/api/admin/emails", { notify: "", reply_to: "", intro: DEFAULT_WORDING.intro, closing: "", signoff: DEFAULT_WORDING.signoff.replaceAll("\n", "\r\n") });
  assert.equal(s.db.sql.prepare("SELECT value FROM settings WHERE key = 'email_signoff'").get().value, "", "standard text saved unchanged (with browser line breaks) stays the standard");

  s.sent.length = 0;
  const t = await call("/api/admin/emails/test", {});
  assert.equal(t.status, 303);
  assert.deepEqual(s.sent.map(x => x.to), ["admin1@example.com"], "a test goes only to the signed-in admin's own address");
  assert.equal(s.sent[0].subject, SUBJECTS.test);
});

test("WS-RS-13: the summary says a confirmation is on its way only right after a new sign-up while sending is on", async () => {
  const s = setup();
  const res = await s.register("ana@example.com", ANA);
  assert.equal(res.headers.get("location"), "/api/rsvp?saved=new");
  const cookie = res.headers.get("set-cookie").split(";")[0];
  const sum = await (await handle(new Request(ORIGIN + "/api/rsvp?saved=new", { headers: { cookie } }), s.env, NOW, s.deps)).text();
  assert.match(sum, /We are emailing a confirmation to a\*\*\*@example\.com/);
  const off = await (await handle(new Request(ORIGIN + "/api/rsvp?saved=new", { headers: { cookie } }), { ...s.env, RESEND_API_KEY: undefined }, NOW, s.deps)).text();
  assert.doesNotMatch(off, /emailing a confirmation/);
  const edited = await (await handle(new Request(ORIGIN + "/api/rsvp?saved=1", { headers: { cookie } }), s.env, NOW, s.deps)).text();
  assert.doesNotMatch(edited, /emailing a confirmation/, "an edit may send nothing, so the page does not promise it");
});

test("WS-RS-15: the 30-day and the daily test-email caps stop sending", async () => {
  const m = setup({ notify: "" });
  for (let i = 0; i < LIMITS.month; i++) m.db.sql.prepare("INSERT INTO email_log (id, at, kind, status) VALUES (?, ?, 'couple', 'sent')").run(`m${i}`, NOW - 2 * 86400 - (i % 20));
  await m.register("ana@example.com", [{ name: "Ana" }]);
  assert.equal(m.sent.length, 0);
  assert.ok(logRows(m.db).some(r => r.detail === "limit_month"));
  const t = setup({ notify: "" });
  for (let i = 0; i < LIMITS.testDay; i++) t.db.sql.prepare("INSERT INTO email_log (id, at, kind, status) VALUES (?, ?, 'test', 'sent')").run(`t${i}`, NOW - 100);
  const { deliver } = await import("../site/worker/email.mjs");
  assert.equal(await deliver(t.env, t.deps, { kind: "test", to: "me@example.com", subject: "S", text: "T", html: "T", now: NOW }), "skipped_limit");
  assert.equal(t.sent.length, 0);
});

test("WS-RS-13/WS-RS-10: a not-attending party gets decline wording and the couple's notice says declined", async () => {
  const { confirmationEmail, coupleEmail, DEFAULT_WORDING } = await import("../site/worker/email.mjs");
  const ctx = { deadline: "March 15, 2027", link: "https://wedding.test/rsvp", contactLines: [] };
  const guests = [{ name: "Ana Test", steak: "rare" }, { name: "Ben Test", steak: "" }];
  const no = confirmationEmail({ guests, attending: "no", wording: DEFAULT_WORDING, ctx, isNew: true });
  for (const part of [no.text, no.html]) {
    assert.match(part, /Not Attending/);
    assert.ok(!/not attending/.test(part), "no lowercase 'not attending'");
    assert.ok(!/so happy you are coming/.test(part));
    assert.ok(!/Thank you for registering/.test(part));
    assert.match(part, /Thank you for responding/);
  }
  const yes = confirmationEmail({ guests, attending: "yes", wording: DEFAULT_WORDING, ctx, isNew: true });
  assert.match(yes.text, /Thank you for registering/);
  assert.match(yes.text, /so happy you are coming!/);
  const bang = confirmationEmail({ guests, attending: "no", ctx, isNew: true, wording: { intro: "Hi.", closing: "Edit at {{link}}. We are so happy you are coming!", signoff: "Love" } });
  assert.ok(!/so happy|!/.test(bang.text), "no stray exclamation mark in the decline email");
  const custom = confirmationEmail({ guests, attending: "no", ctx, isNew: true, wording: { intro: "Thank you for registering, friends.", closing: "Edit at {{link}}. We are so happy you are coming.", signoff: "Love" } });
  assert.match(custom.text, /Thank you for responding, friends\./);
  assert.ok(!/so happy/.test(custom.text));
  const note = coupleEmail({ guests, changes: [], isNew: true, adminUrl: "https://wedding.test/a", attending: "no" });
  assert.equal(note.subject, "RSVP: Ana Test and Ben Test declined");
  assert.match(note.text, /^A Party has responded\. Please see the guests below:\n• Ana Test: declined\n• Ben Test: declined/);
  const many = coupleEmail({ guests: [{ name: "A\nBcc: x@y.z" }], changes: [], isNew: true, adminUrl: "u", attending: "yes" });
  assert.ok(!/[\r\n]/.test(many.subject), "no line breaks in the subject");
});

test("WS-RS-13/WS-RS-10: the HTML emails show words that link, the plain text keeps the address", async () => {
  const { confirmationEmail, coupleEmail, DEFAULT_WORDING } = await import("../site/worker/email.mjs");
  const ctx = { deadline: "March 15, 2027", link: "https://wedding.test/rsvp", contactLines: [] };
  const guests = [{ name: "Ana Test", steak: "rare" }];
  for (const attending of ["yes", "no"]) {
    const m = confirmationEmail({ guests, attending, wording: DEFAULT_WORDING, ctx, isNew: true });
    assert.match(m.html, /<a href="https:\/\/wedding\.test\/rsvp"[^>]*>our RSVP page<\/a>/);
    assert.ok(!/>\s*https:\/\/wedding\.test\/rsvp/.test(m.html), "no bare address shown");
    assert.match(m.text, /at https:\/\/wedding\.test\/rsvp\./);
  }
  const c = coupleEmail({ guests, changes: [], isNew: true, adminUrl: "https://wedding.test/a", attending: "yes" });
  assert.match(c.html, /<a href="https:\/\/wedding\.test\/a">open the Parties page<\/a>/);
  assert.match(c.text, /^See every response: https:\/\/wedding\.test\/a$/m);
});
