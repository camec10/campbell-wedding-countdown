// Unit tests for the validator scope and report checker (free, no AI).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { specRows, scope, scopeFile, idsFromScopeFile, parseReport, checkReport, refProblems, SPEC, HEADER } from "../.github/scripts/validator-report.mjs";

const spec = `# Spec\n\n| ID | Invariant | Pass |\n| --- | --- | --- |\n| INV-1 | Date | July 14 |\n| INV-2 | Widgets | only listed |\n\n| ID | Cap | Pass |\n| --- | --- | --- |\n| LK-1 | Light | ivory |\n| WS-INV-2 | Hosts | Cloudflare |\n| WS-LK-1 | Look | see LK-1 |\n| WS-RS-1 | Find | form; limits in WS-RS-2 |\n| WS-RS-2 | Limits | those of WS-RS-1 |\n| TK-1 | Tasks | list |\n`;
const ok = rows => `VERDICT: PASS\n\n${HEADER}\n| --- | --- | --- |\n${rows.map(([i, r, e]) => `| ${i} | ${r} | ${e || "checked `file.js:1` and the test"} |`).join("\n")}\n`;

test("specRows reads IDs in order", () => {
  assert.deepEqual(specRows(spec).map(r => r.id), ["INV-1", "INV-2", "LK-1", "WS-INV-2", "WS-LK-1", "WS-RS-1", "WS-RS-2", "TK-1"]);
});
test("scope: INV always, mentioned IDs, and path families", () => {
  assert.deepEqual(scope(spec, "x", false, []), ["INV-1", "INV-2"]);
  assert.deepEqual(scope(spec, "changed WS-RS-2 here", false, ["site/a.js"]), ["INV-1", "INV-2", "WS-INV-2", "WS-LK-1", "WS-RS-2"]);
  assert.deepEqual(scope(spec, "", false, ["widgets/countdown/widget.js"]), ["INV-1", "INV-2", "LK-1"]);
  assert.deepEqual(scope(spec, "", false, ["widgets/tasks/widget.js"]), ["INV-1", "INV-2", "LK-1", "TK-1"]);
  assert.equal(scope(spec, "", true).length, 8);
});
test("scope file round trips", () => {
  assert.deepEqual(idsFromScopeFile(scopeFile(["INV-1", "WS-RS-2"])), ["INV-1", "WS-RS-2"]);
});
test("a complete report passes", () => {
  assert.deepEqual(checkReport(ok([["INV-1", "PASS"], ["INV-2", "NOT RUN"]]), spec, ["INV-1", "INV-2"]), []);
});
test("rejects: missing ID, duplicate, group, unknown word, unknown ID", () => {
  const p = checkReport(ok([["INV-1", "PASS"], ["INV-1", "PASS"], ["INV-2..4", "PASS"], ["LK-1", "NOT AFFECTED"], ["XX-9", "PASS"]]), spec, ["INV-1", "INV-2"]);
  assert.match(p.join("\n"), /missing row for INV-2/);
  assert.match(p.join("\n"), /INV-1 appears 2 times/);
  assert.match(p.join("\n"), /one spec ID/);
  assert.match(p.join("\n"), /must be one of/);
  assert.match(p.join("\n"), /XX-9/);
});
test("rejects prose, wrong header, wrong first line, thin evidence", () => {
  assert.ok(checkReport("all rows PASS, tests 236/236", spec, ["INV-1"]).length >= 2);
  assert.match(checkReport(ok([["INV-1", "PASS", "ok"]]), spec, ["INV-1"]).join(), /evidence/);
  assert.match(checkReport(ok([["INV-1", "PASS"]]).replace("VERDICT: PASS", "Verdict: PASS"), spec, ["INV-1"]).join(), /first line/);
});
test("verdict must match rows; FAIL needs a code reference", () => {
  assert.match(checkReport(ok([["INV-1", "FAIL"]]), spec, ["INV-1"]).join(), /PASS but a row is FAIL/);
  assert.match(checkReport(ok([["INV-1", "PASS"]]).replace("PASS\n", "FAIL\n"), spec, ["INV-1"]).join(), /no row is FAIL/);
  assert.match(checkReport(ok([["INV-1", "FAIL", "the date is wrong somewhere"]]).replace("PASS\n", "FAIL\n"), spec, ["INV-1"]).join(), /backticks/);
  assert.deepEqual(checkReport(ok([["INV-1", "FAIL"]]).replace("PASS\n", "FAIL\n"), spec, ["INV-1"]), []);
});
test("parseReport reads rows", () => {
  const r = parseReport(ok([["INV-1", "PASS", "a | b"]]));
  assert.equal(r.rows.length, 1);
});
test("refProblems flags missing IDs and lists mutual pairs", () => {
  const r = refProblems(spec.replace("see LK-1", "see LK-9"));
  assert.deepEqual(r.errors, ["WS-LK-1 mentions LK-9, which is not a row in the spec"]);
  assert.deepEqual(r.mutual, ["WS-RS-1 and WS-RS-2 name each other"]);
});
test("the real spec has no row that mentions a missing ID", () => {
  assert.deepEqual(refProblems(readFileSync(SPEC, "utf8")).errors, []);
});
