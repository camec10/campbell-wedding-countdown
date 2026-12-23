// Unit tests for the WS-INV-3 guard and the feature/validator file split (free, no AI, made-up data only).
import test from "node:test";
import assert from "node:assert/strict";
import { checkName, checkText, checkFiles } from "../.github/scripts/site-guard.mjs";
import { isFeatureFile, isRuleFile } from "../.github/scripts/separation.mjs";

test("names: guest and export files are blocked, ordinary files are not", () => {
  for (const f of [".env", "site/worker/.env.production", "site/guests.xlsx", "site/dump.sql", "site/rsvps.csv", "site/content/guest-list.json", "data/export.csv"])
    assert.ok(checkName(f).length, f);
  for (const f of ["site/index.html", "site/content/faqs.json", ".env.example", "site/worker/schema.sql.md", "assets/florence.jpg"])
    assert.deepEqual(checkName(f), [], f);
});
test("names: no photo files under site/ (WS-PH-1); the widget photo and SVG icons are fine", () => {
  for (const f of ["site/images/home-1.jpg", "site/content/IMG_3520.JPEG", "site/sample/a.png", "site/dist/x.webp", "site/worker/p.heic"])
    assert.ok(checkName(f).some(k => k.includes("R2")), f);
  for (const f of ["assets/florence.jpg", "site/icon.svg", "site/fonts/a.woff2"])
    assert.deepEqual(checkName(f), [], f);
});
test("names: the sample content set may use guest-style names, but never xlsx/sql/env", () => {
  assert.deepEqual(checkName("site/sample/guests.json"), []);
  assert.deepEqual(checkName("site/sample/parties.csv"), []);
  assert.ok(checkName("site/sample/guests.xlsx").length);
});
test("names: a structure-only D1 migration may be .sql, other .sql files stay blocked", () => {
  assert.deepEqual(checkName("site/worker/migrations/0001_guests.sql"), []);
  assert.ok(checkName("site/worker/guests.sql").length);
  assert.ok(checkName("site/worker/migrations/sub/dump.sql").length);
  const read = f => ({ "site/worker/migrations/0001_a.sql": "CREATE TABLE t (a TEXT); -- insert into x values (1)",
    "site/worker/migrations/0002_b.sql": "INSERT INTO guests (name) VALUES ('Zed Q');",
    "site/worker/migrations/0003_c.sql": "create table u (a int);\n  values ('x')" })[f];
  const out = checkFiles(Object.keys({ "site/worker/migrations/0001_a.sql": 1, "site/worker/migrations/0002_b.sql": 1, "site/worker/migrations/0003_c.sql": 1 }), read);
  assert.deepEqual(out.map(p => p.split(": ")[0]), ["site/worker/migrations/0002_b.sql:1", "site/worker/migrations/0003_c.sql:2"]);
});
test("text: emails are blocked unless on a reserved domain", () => {
  assert.equal(checkText('<a href="mailto:jane.doe@gmail.com">').length, 1);
  assert.equal(checkText("hello@thecampbellwedding2027.com").length, 1);
  assert.equal(checkText("sample@example.com, a@mail.test").length, 0);
});
test("text: phone numbers are blocked unless in the fictional 555-01xx range", () => {
  for (const s of ["call +1 (555) 234-5678", "tel:+393331234567", "sms:+1-212-867-5309", "212.867.5309", "(212) 867-5309"])
    assert.ok(checkText(s).length, s);
  for (const s of ["(212) 555-0123", "+1 212 555 0142", "July 12-15, 2027", "2027-07-14T17:00:00+02:00", "width: 1200px; height: 630"])
    assert.equal(checkText(s).length, 0, s);
});
test("text: token-looking lines are blocked", () => {
  for (const s of ["const key = 're_" + "a".repeat(24) + "'", "Authorization: Bearer " + "x".repeat(30), 'api_key: "' + "Ab1".repeat(8) + '"', "-----BEGIN PRIVATE KEY-----", "ghp_" + "A".repeat(36)])
    assert.ok(checkText(s).length, s);
  assert.equal(checkText("const token = env.RESEND_API_KEY;").length, 0);
});
test("files: only text files under site/ get the content scan; lock files are skipped", () => {
  const files = { "site/a.html": "ok a@b.com", "assets/n.md": "a@b.com", "site/package-lock.json": "a@b.com" };
  const p = checkFiles(Object.keys(files), f => files[f]);
  assert.deepEqual(p, ["site/a.html:1: email address"]);
});
test("split: site/ is a feature path; the judge, workflows and package.json are validator-side", () => {
  for (const f of ["site/index.html", "site/worker/index.js", "assets/x.jpg", "widgets/tasks/widget.js"]) assert.ok(isFeatureFile(f, ["widgets/tasks"]), f);
  for (const f of [".github/scripts/site-guard.mjs", ".claude/agents/spec-validator.md", ".claude/skills/run-spec-validator/SKILL.md", "package.json"]) assert.ok(isRuleFile(f), f);
  for (const f of ["docs/capability-spec.md", "CLAUDE.md", "changelog/x.md", "test/site-guard.test.mjs"]) assert.ok(!isFeatureFile(f) && !isRuleFile(f), f);
  assert.ok(!isRuleFile("site/package.json"), "a package.json inside site/ is site code, not the root one");
});
