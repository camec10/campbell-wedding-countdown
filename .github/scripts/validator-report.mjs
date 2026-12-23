// Free (no AI) helpers that make every spec-validator report cover the same thing in the same shape.
//
//   node .github/scripts/validator-report.mjs scope <base-sha> <head-sha> [--all]
//       Prints the validator's scope: the spec IDs it must give one row each. Written by the workflow to
//       spec-validation-scope.md so the agent doesn't choose what to check.
//   node .github/scripts/validator-report.mjs check <report.md> <scope.md>
//       Rejects a report that is not in the fixed shape or misses a scoped ID (exit 1, one problem per line).
//   node .github/scripts/validator-report.mjs refs
//       Fails if a spec row mentions an ID that is not a row; lists rows that name each other for review.
//
// Scope rule (scope()): every INV-* row; every ID the diff mentions (in the spec, a test or any changed file);
// every WS-INV and WS-LK row when site/ changes; every widget row (everything but WS-* and TK-*) when
// widgets/countdown/ changes; every TK and LK row when widgets/tasks/ changes. --all gives every row.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const SPEC = "docs/capability-spec.md";
export const WORDS = ["PASS", "FAIL", "NOT RUN", "NOT PRESENT"];
export const HEADER = "| ID | Result | Evidence |";
const ID_RE = /\b(?:WS-)?[A-Z]{2,3}-\d+\b/g;
const ROW_ID = /^(?:WS-)?[A-Z]{2,3}-\d+$/;
const NOT_IDS = new Set(["SHA-256"]);

// Every spec row's ID, in spec order, with its row text.
export function specRows(text) {
  const rows = [];
  for (const line of text.split("\n")) {
    const m = /^\|\s*((?:WS-)?[A-Z]{2,3}-\d+)\s*\|/.exec(line);
    if (m && !rows.some(r => r.id === m[1])) rows.push({ id: m[1], text: line });
  }
  return rows;
}
const idsIn = s => [...new Set(s.match(ID_RE) || [])].filter(i => !NOT_IDS.has(i));

// The IDs to report on. changedText: text of the diff (all changed lines and file paths).
export function scope(specText, changedText, all = false, files = []) {
  const rows = specRows(specText);
  const known = new Set(rows.map(r => r.id));
  if (all) return rows.map(r => r.id);
  const mentioned = new Set(idsIn(changedText).filter(i => known.has(i)));
  const site = files.some(f => f.startsWith("site/"));
  const countdown = files.some(f => f.startsWith("widgets/countdown/"));
  const tasks = files.some(f => f.startsWith("widgets/tasks/"));
  const want = id =>
    /^INV-/.test(id) || mentioned.has(id) ||
    (site && /^WS-(INV|LK)-/.test(id)) ||
    (countdown && !/^(WS|TK)-/.test(id)) ||
    (tasks && /^(TK|LK)-/.test(id));
  return rows.filter(r => want(r.id)).map(r => r.id);
}

// A report's table rows: [{id, result, evidence}], plus problems with the table itself.
export function parseReport(text) {
  const lines = text.split("\n");
  const problems = [];
  if (lines[0].trim() !== "VERDICT: PASS" && lines[0].trim() !== "VERDICT: FAIL") problems.push("first line must be exactly VERDICT: PASS or VERDICT: FAIL");
  const h = lines.findIndex(l => l.trim() === HEADER);
  if (h < 0) return { rows: [], problems: [...problems, `no table with the header ${HEADER}`] };
  if (!/^\|\s*-+\s*\|\s*-+\s*\|\s*-+\s*\|$/.test((lines[h + 1] || "").trim())) problems.push("the table header must be followed by | --- | --- | --- |");
  const rows = [];
  for (let i = h + 2; i < lines.length && lines[i].trim().startsWith("|"); i++) {
    const cells = lines[i].trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(c => c.trim());
    if (cells.length < 3) { problems.push(`row ${i - h - 1} does not have three columns`); continue; }
    rows.push({ id: cells[0], result: cells[1], evidence: cells.slice(2).join("|").trim() });
  }
  return { rows, problems, verdict: lines[0].trim().replace("VERDICT: ", "") };
}

// Problems with a report against the spec and the scope; empty means the report is acceptable.
export function checkReport(text, specText, scoped) {
  const { rows, problems, verdict } = parseReport(text);
  const known = new Set(specRows(specText).map(r => r.id));
  const seen = new Map();
  for (const r of rows) {
    if (!ROW_ID.test(r.id)) problems.push(`row "${r.id}": the ID column must be one spec ID (no groups, ranges or names)`);
    else if (!known.has(r.id)) problems.push(`row ${r.id}: not an ID in the spec`);
    seen.set(r.id, (seen.get(r.id) || 0) + 1);
    if (!WORDS.includes(r.result)) problems.push(`row ${r.id}: result "${r.result}" must be one of ${WORDS.join(", ")}`);
    if (r.evidence.length < 10) problems.push(`row ${r.id}: evidence is empty or too short`);
    if (r.result === "FAIL" && !/`[^`]+`/.test(r.evidence)) problems.push(`row ${r.id}: a FAIL needs evidence naming a file or test in backticks`);
  }
  for (const [id, n] of seen) if (n > 1) problems.push(`row ${id} appears ${n} times`);
  for (const id of scoped) if (!seen.has(id)) problems.push(`missing row for ${id}`);
  const anyFail = rows.some(r => r.result === "FAIL");
  if (verdict === "PASS" && anyFail) problems.push("VERDICT: PASS but a row is FAIL");
  if (verdict === "FAIL" && !anyFail && rows.length) problems.push("VERDICT: FAIL but no row is FAIL (name the failing ID in a row)");
  return problems;
}

// Cross-reference problems in the spec: rows mentioning an ID that is not a row. Returns { errors, mutual }.
// mutual lists pairs of rows that name each other: often fine, but worth a look (a circular "see the other row").
export function refProblems(specText) {
  const rows = specRows(specText);
  const known = new Set(rows.map(r => r.id));
  const refs = new Map(rows.map(r => [r.id, new Set(idsIn(r.text.replace(/^\|\s*[^|]+\|/, "")).filter(i => i !== r.id))]));
  const errors = [], mutual = [];
  for (const [id, set] of refs) for (const t of set) {
    if (!known.has(t)) errors.push(`${id} mentions ${t}, which is not a row in the spec`);
    else if (id < t && refs.get(t).has(id)) mutual.push(`${id} and ${t} name each other`);
  }
  return { errors, mutual };
}

export function scopeFile(ids) {
  return ["# Validator scope", "", "Give exactly one row in the report table for each ID below, in this order, with one of: " + WORDS.join(", ") + ".", "", ...ids.map(i => `- ${i}`), ""].join("\n");
}
export const idsFromScopeFile = t => t.split("\n").filter(l => /^- \S/.test(l)).map(l => l.slice(2).trim());

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
function main() {
  const [cmd, a, b, flag] = process.argv.slice(2);
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 });
  if (cmd === "scope") {
    const spec = readFileSync(SPEC, "utf8");
    const diff = git("diff", `${a}...${b}`);
    const names = git("diff", "--name-only", `${a}...${b}`);
    process.stdout.write(scopeFile(scope(spec, names + "\n" + diff, flag === "--all", names.split("\n").filter(Boolean))));
  } else if (cmd === "check") {
    const p = checkReport(readFileSync(a, "utf8"), readFileSync(SPEC, "utf8"), idsFromScopeFile(readFileSync(b, "utf8")));
    if (p.length) { console.error(p.join("\n")); process.exit(1); }
    console.log("Report is in the required shape.");
  } else if (cmd === "refs") {
    const { errors, mutual } = refProblems(readFileSync(SPEC, "utf8"));
    for (const m of mutual) console.log(`review: ${m}`);
    if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
    console.log("No row mentions a missing ID.");
  } else { console.error("usage: validator-report.mjs scope <base> <head> [--all] | check <report> <scope> | refs"); process.exit(2); }
}
