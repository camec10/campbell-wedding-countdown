// The database diagram in the README is drawn from the migrations (scripts/database-diagram.mjs).
// After a merge that changes a migration, an Action redraws docs/erd/*.svg and commits them to main.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readSchema } from "../scripts/database-diagram.mjs";

test("the reader sees the tables, keys and foreign keys in the migrations", () => {
  const s = readSchema();
  const col = (t, c) => s[t].find(x => x[0] === c);
  assert.ok(s.parties && s.guests && s.party_history && s.photos && s.email_log && s.settings);
  assert.equal(col("parties", "id")[2], "pk");
  assert.deepEqual([col("guests", "party_id")[2], col("guests", "party_id")[3]], ["fk", "parties"]);
  assert.ok(col("parties", "email"), "a column added by ALTER TABLE is read");
  assert.equal(col("photos", "name")[2], "uq");
});

test("the reader follows ALTER TABLE ADD COLUMN and DROP TABLE", () => {
  const dir = mkdtempSync(join(tmpdir(), "erd-"));
  writeFileSync(join(dir, "0001.sql"), "CREATE TABLE a (\n  id INTEGER PRIMARY KEY,\n  n TEXT NOT NULL\n);\nCREATE TABLE b (\n  id INTEGER PRIMARY KEY\n);\n");
  writeFileSync(join(dir, "0002.sql"), "ALTER TABLE a ADD COLUMN extra TEXT NOT NULL DEFAULT '';\nDROP TABLE b;\n");
  const s = readSchema(dir);
  assert.deepEqual(s.a.map(c => c[0]), ["id", "n", "extra"]);
  assert.equal(s.b, undefined);
});

test("a new table that has no layout still gets drawn", () => {
  const dir = mkdtempSync(join(tmpdir(), "erd-m-")), out = mkdtempSync(join(tmpdir(), "erd-o-"));
  writeFileSync(join(dir, "0001.sql"), "CREATE TABLE brand_new (\n  id INTEGER PRIMARY KEY,\n  thing TEXT\n);\n");
  execFileSync("node", ["scripts/database-diagram.mjs"], { env: { ...process.env, ERD_MIGRATIONS: dir, ERD_OUT: out } });
  assert.match(readFileSync(join(out, "schema.svg"), "utf8"), />brand_new</);
});
