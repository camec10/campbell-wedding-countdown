// Tests for the name lookup: WS-RS-1, WS-RS-11, WS-INV-3, WS-INV-4 (made-up names only).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { normalizeName } from "../site/worker/names.mjs";
import { decide, LIMITS } from "../site/worker/rate-limit.mjs";
import { findParty, lookup } from "../site/worker/lookup.mjs";
import { handle } from "../site/worker/index.mjs";

// A minimal D1 look-alike over node:sqlite, running the real migrations.
function makeDb() {
  const sql = new DatabaseSync(":memory:");
  const dir = new URL("../site/worker/migrations/", import.meta.url);
  for (const f of readdirSync(dir).sort()) sql.exec(readFileSync(new URL(f, dir), "utf8"));
  sql.exec("PRAGMA foreign_keys = ON");
  const db = { sql, prepare: q => { const st = sql.prepare(q); let args = [];
    const api = { bind: (...a) => { args = a; return api; },
      all: async () => ({ results: st.all(...args) }), run: async () => { st.run(...args); return { success: true }; } };
    return api; } };
  return db;
}
function addParty(db, id, names, spellings = {}) {
  db.sql.prepare("INSERT INTO parties (id, created_at) VALUES (?, 0)").run(id);
  names.forEach((n, i) => {
    const g = db.sql.prepare("INSERT INTO guests (party_id, name, name_key, position) VALUES (?, ?, ?, ?)").run(id, n, normalizeName(n), i);
    for (const s of spellings[n] || []) db.sql.prepare("INSERT INTO guest_spellings (guest_id, spelling, spelling_key) VALUES (?, ?, ?)").run(g.lastInsertRowid, s, normalizeName(s));
  });
}
function seeded() {
  const db = makeDb();
  addParty(db, "p1", ["Sarah Fortune", "Tom Fortune", "Ana Fortune"], { "Sarah Fortune": ["Sally Fortune", "Sarah Müller"] });
  addParty(db, "p2", ["Jose Álvarez", "Maria Álvarez"]);
  addParty(db, "p3", ["Pat Smith"]);
  addParty(db, "p4", ["Pat Smith"]); // same name in two parties
  return db;
}

test("WS-RS-1: matching ignores case, accents and extra spaces, and is otherwise exact", () => {
  assert.equal(normalizeName("  SARAH   fortune "), "sarah fortune");
  assert.equal(normalizeName("José Álvarez"), normalizeName("jose alvarez"));
  assert.equal(normalizeName("Zoë  O’Neil"), "zoe o'neil");
  assert.notEqual(normalizeName("Sarah"), normalizeName("Sarah Fortune"));
  assert.equal(normalizeName(42), "");
});

test("WS-RS-1/11: one exact match returns the party's names in order", async () => {
  const db = seeded();
  assert.deepEqual(await findParty(db, "sarah  FORTUNE"), { found: true, party: { id: "p1", names: ["Sarah Fortune", "Tom Fortune", "Ana Fortune"] } });
  assert.deepEqual((await findParty(db, "jose alvarez")).party.id, "p2");
});

test("WS-RS-1: alternate spellings match the same way", async () => {
  const db = seeded();
  assert.equal((await findParty(db, "SALLY fortune")).party.id, "p1");
  assert.equal((await findParty(db, "sarah muller")).party.id, "p1");
});

test("WS-RS-1/INV-4: no partial or fuzzy match; none and ambiguous look identical", async () => {
  const db = seeded();
  for (const q of ["Sarah", "Fortune", "Sara Fortune", "Sarah Fortun", "%", "", "   ", "Sarah Fortune' OR '1'='1"]) {
    assert.deepEqual(await findParty(db, q), { found: false }, q);
  }
  assert.deepEqual(await findParty(db, "Pat Smith"), { found: false }); // two parties
  assert.deepEqual(await findParty(db, "Nobody Here"), { found: false });
});

test("WS-RS-1: rate limit rules (per minute, failures per hour, site-wide)", () => {
  const now = 10000;
  const burst = n => Array.from({ length: n }, (_, i) => ({ at: now - 5 - i, ok: 1 }));
  assert.equal(decide(burst(9), burst(9), now).allowed, true);
  const tenth = decide(burst(10), burst(10), now);
  assert.equal(tenth.allowed, false);
  assert.ok(tenth.retryAfter >= 1 && tenth.retryAfter <= 60);
  // 30 failures spread over 29 minutes pause the visitor for an hour from the last one
  const fails = Array.from({ length: 30 }, (_, i) => ({ at: now - 1740 + i * 60, ok: 0 })); // last at now-1740+1740 = now
  const paused = decide(fails.slice(0, 30).map(a => ({ ...a, at: a.at - 120 })), [], now);
  assert.equal(paused.allowed, false);
  assert.ok(paused.retryAfter > 3000 && paused.retryAfter <= 3600);
  assert.equal(decide(fails.slice(0, 29).map(a => ({ ...a, at: a.at - 120 })), [], now).allowed, true);
  // pause ends an hour after the 30th failure
  assert.equal(decide(fails.map(a => ({ ...a, at: a.at - 3700 })), [], now).allowed, true);
  // 30 failures spread over more than an hour do not pause
  const slow = Array.from({ length: 30 }, (_, i) => ({ at: now - 7100 + i * 130, ok: 0 }));
  assert.equal(decide(slow, [], now).allowed, true);
  // site-wide cap
  const site = Array.from({ length: LIMITS.siteWidePerHour }, (_, i) => ({ at: now - 3000 + i }));
  const cap = decide([], site, now);
  assert.equal(cap.allowed, false);
  assert.ok(cap.retryAfter > 0 && cap.retryAfter <= 3600);
  assert.equal(decide([], site.slice(1), now).allowed, true);
});

test("WS-RS-1/11: lookup records attempts, limits a visitor, and keeps visitors apart", async () => {
  const db = seeded();
  let now = 1_000_000;
  for (let i = 0; i < 10; i++) assert.equal((await lookup(db, { name: "Nobody Here", visitor: "v1", now })).limited, false);
  const blocked = await lookup(db, { name: "Sarah Fortune", visitor: "v1", now });
  assert.equal(blocked.limited, true);
  assert.equal(blocked.found, undefined); // never answers while limited
  assert.equal((await lookup(db, { name: "Sarah Fortune", visitor: "v2", now })).found, true);
  now += 61;
  assert.equal((await lookup(db, { name: "Sarah Fortune", visitor: "v1", now })).found, true);
});

test("WS-RS-11: 30 failures in an hour pause lookups for an hour, even for a right name", async () => {
  const db = seeded();
  let now = 2_000_000;
  for (let i = 0; i < 30; i++) { await lookup(db, { name: "Nobody " + i, visitor: "v1", now }); now += 20; }
  const r = await lookup(db, { name: "Sarah Fortune", visitor: "v1", now });
  assert.equal(r.limited, true);
  assert.ok(r.retryAfter > 3000);
  assert.equal((await lookup(db, { name: "Sarah Fortune", visitor: "v1", now: now + 3600 })).found, true);
});

test("WS-RS-11: old attempts are deleted and only a hash of the visitor is stored", async () => {
  const db = seeded();
  await lookup(db, { name: "x y", visitor: "abc", now: 100 });
  await lookup(db, { name: "x y", visitor: "abc", now: 100 + 7300 });
  const rows = db.sql.prepare("SELECT visitor, at FROM lookup_attempts").all();
  assert.deepEqual(rows.map(r => r.at), [7400]);
});

const post = (body, ip = "203.0.113.7", raw) => new Request("https://x.test/api/lookup", { method: "POST", headers: { "cf-connecting-ip": ip, origin: "https://x.test", "content-type": "application/json" }, body: raw ?? JSON.stringify(body) });

test("WS-RS-11: the endpoint answers found, not found, 400, 404, 405, 429 and stores no address", async () => {
  const db = seeded();
  const env = { DB: db, VISITOR_SALT: "test-salt" };
  const ok = await handle(post({ name: "Sarah Fortune" }), env, 5000);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("cache-control"), "no-store");
  assert.deepEqual(await ok.json(), { found: true, party: { id: "p1", names: ["Sarah Fortune", "Tom Fortune", "Ana Fortune"] } });
  assert.deepEqual(await (await handle(post({ name: "Pat Smith" }), env, 5001)).json(), { found: false });
  assert.deepEqual(await (await handle(post({ name: "Nobody Here" }), env, 5002)).json(), { found: false });
  assert.equal((await handle(post({ name: "x".repeat(101) }), env, 5003)).status, 400);
  assert.equal((await handle(post({ name: 5 }), env, 5003)).status, 400);
  assert.equal((await handle(post(null, "1.1.1.1", "not json"), env, 5003)).status, 400);
  assert.equal((await handle(new Request("https://x.test/api/lookup"), env, 5003)).status, 405);
  assert.equal((await handle(new Request("https://x.test/other", { method: "POST" }), env, 5003)).status, 404);
  assert.equal((await handle(post({ name: "a b" }), { DB: db }, 5004)).status, 503);
  for (let i = 0; i < 20; i++) await handle(post({ name: "Nobody" }, "198.51.100.9"), env, 6000);
  const limited = await handle(post({ name: "Sarah Fortune" }, "198.51.100.9"), env, 6000);
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("retry-after")) >= 1);
  const stored = db.sql.prepare("SELECT visitor FROM lookup_attempts").all().map(r => r.visitor);
  assert.ok(stored.length > 0 && stored.every(v => /^[0-9a-f]{64}$/.test(v)));
  assert.ok(!stored.some(v => v.includes("198.51.100") || v.includes("203.0.113")));
});

test("WS-INV-3: the schema holds structure only, no guest rows", () => {
  const dir = new URL("../site/worker/migrations/", import.meta.url);
  for (const f of readdirSync(dir)) assert.doesNotMatch(readFileSync(new URL(f, dir), "utf8"), /INSERT\s+INTO/i, f);
});
