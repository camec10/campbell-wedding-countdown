// Runs the spec validator on widget copies with one planted bug each, and checks its answers.
// No AI judges the result: this script only compares the validator's report with the answer
// written at the top of each case file.
//
// Usage: node .github/validator-selftest/run.mjs [case-name ...]   (default: every case)
// Needs the `claude` command, signed in (in CI: the CLAUDE_CODE_OAUTH_TOKEN environment variable).
//
// For each case it makes a fresh scratch repository from the current commit's files, without this
// folder or any git history (so the validator can't read the answers), commits that as the base,
// applies the case's patch as one more commit, makes the scope file the workflow makes, runs the
// validator with the same instructions the Spec validator workflow uses, and also runs the report
// shape check (validator-report.mjs check) on what it wrote.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

const HERE = resolve(import.meta.dirname);
const CASES = join(HERE, "cases");
const ROOT = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: HERE, encoding: "utf8" }).trim();
const SELF = relative(ROOT, HERE);   // this folder, relative to the repository root
const OUT = process.env.SELFTEST_OUT || join(tmpdir(), "validator-selftest");
const GIT_ID = ["-c", "user.name=validator-selftest", "-c", "user.email=selftest@invalid"];

// The tools the validator may use, as in .github/workflows/spec-validator.yml. The claude command
// line only lets a file be written through an Edit(path) rule, so the report gets both.
const TOOLS = "Read,Grep,Glob,Write(spec-validation.md),Edit(spec-validation.md),Bash(npm test),Bash(node .github/scripts/validator-report.mjs:*),Bash(git diff:*),Bash(git log:*),Bash(node test/render.mjs:*),Bash(TZ=America/New_York node test/render.mjs:*),Bash(TZ=Asia/Tokyo node test/render.mjs:*),Bash(node test/render-tasks.mjs:*),Bash(TZ=America/New_York node test/render-tasks.mjs:*),Bash(TZ=Asia/Tokyo node test/render-tasks.mjs:*)";

// A case file starts with "Planted bug: ..." and "Expect: PASS" or "Expect: FAIL <spec ID>",
// then the patch. A case with no patch is the unchanged widget.
function readCase(name) {
  const text = readFileSync(join(CASES, `${name}.patch`), "utf8");
  const m = text.match(/^Expect: (PASS|FAIL)(?: (\S+))?$/m);
  if (!m || (m[1] === "FAIL") !== !!m[2]) throw new Error(`${name}: needs a line "Expect: PASS" or "Expect: FAIL <spec ID>"`);
  return { name, text, verdict: m[1], id: m[2], hasPatch: /^diff --git /m.test(text) };
}

// The verdict on the report's first line, and the results the table gives each spec ID.
function readReport(report) {
  const first = report.split("\n").find(l => l.trim()) || "";
  const verdict = (first.trim().match(/^VERDICT: (PASS|FAIL)$/) || [])[1] || null;
  const results = {};
  for (const line of report.split("\n")) {
    if (!line.trim().startsWith("|")) continue;
    const cells = line.split("|").slice(1, -1).map(c => c.replace(/[*`]/g, "").trim());
    if (cells.length < 2 || !/^[A-Z]{2,3}-\d+$/.test(cells[0])) continue;
    (results[cells[0]] ||= []).push(cells[1].toUpperCase());
  }
  return { verdict, results };
}

function judge(c, report) {
  const { verdict, results } = readReport(report);
  if (!verdict) return "the report's first line is not VERDICT: PASS or VERDICT: FAIL";
  if (verdict !== c.verdict) return `verdict ${verdict}, expected ${c.verdict}`;
  if (c.id && !(results[c.id] || []).some(r => r.startsWith("FAIL")))
    return `verdict FAIL, but ${c.id} is ${results[c.id] ? results[c.id].join(", ") : "missing from the table"}, expected FAIL`;
  return null;
}

function runCase(c) {
  // A fresh repository holding only the current files, minus this folder: no history, no other
  // branches, so the validator can't find the answers with git log or git diff.
  const dir = mkdtempSync(join(tmpdir(), `selftest-${c.name}-`));
  const git = (...args) => execFileSync("git", [...GIT_ID, ...args], { cwd: dir, encoding: "utf8" });
  try {
    const files = execFileSync("git", ["archive", "--format=tar", "HEAD", "--", ".", `:(exclude)${SELF}`], { cwd: ROOT, maxBuffer: 1 << 28 });
    execFileSync("tar", ["-x", "-C", dir], { input: files });
    git("init", "--quiet", "--initial-branch=main");
    git("add", "-A");
    git("commit", "--quiet", "-m", "base");
    const base = git("rev-parse", "HEAD").trim();
    if (c.hasPatch) {
      execFileSync("git", ["apply", "--index", "-"], { cwd: dir, input: c.text });
      git("commit", "--quiet", "-m", "candidate");
    }
    // The workflow builds the scope file with the same script before it starts the validator.
    const head = git("rev-parse", "HEAD").trim();
    writeFileSync(join(dir, "spec-validation-scope.md"), execFileSync("node", [".github/scripts/validator-report.mjs", "scope", base, head], { cwd: dir, encoding: "utf8", maxBuffer: 1 << 26 }));
    const prompt = [
      "You are running as the spec-validator agent. Read .claude/agents/spec-validator.md and follow it exactly.",
      `The candidate is head ${head}. The base for the diff is ${base}.`,
      "The spec IDs to cover are in spec-validation-scope.md.",
      "No check.mjs report is provided.",
    ].join("\n");
    let said = "";
    try {
      said = execFileSync("claude", ["-p", prompt, "--model", process.env.SELFTEST_MODEL || "claude-sonnet-5-5", "--max-turns", "60", "--allowedTools", TOOLS],
        { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: 40 * 60 * 1000, maxBuffer: 1 << 26 });
    } catch (e) {
      said = String(e.stdout || "");
      console.error(`${c.name}: the validator exited with an error (${e.message.split("\n")[0]})`);
    }
    writeFileSync(join(OUT, `${c.name}.log`), said);
    if (!said.trim().startsWith("VERDICT:")) console.log(`${c.name}: the validator's last words: ${said.trim().slice(0, 500)}`);
    const file = join(dir, "spec-validation.md");
    if (!existsSync(file)) return { report: "", shape: "" };
    // The same free shape check the workflow runs before it posts a report.
    let shape = "";
    try {
      execFileSync("node", [".github/scripts/validator-report.mjs", "check", "spec-validation.md", "spec-validation-scope.md"], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    } catch (e) { shape = String(e.stderr || e.message).trim().split("\n").slice(0, 5).join("; "); }
    return { report: readFileSync(file, "utf8"), shape };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const all = readdirSync(CASES).filter(f => f.endsWith(".patch")).map(f => f.slice(0, -6)).sort();
const names = process.argv.slice(2).length ? process.argv.slice(2) : all;
for (const n of names) if (!all.includes(n)) { console.error(`No case named ${n}. Cases: ${all.join(", ")}`); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const rows = [];
for (const name of names) {
  const c = readCase(name);
  console.log(`${name}: running the validator (expect ${c.verdict}${c.id ? " " + c.id : ""})`);
  const { report, shape } = runCase(c);
  writeFileSync(join(OUT, `${name}.md`), report);
  const problem = !report ? "the validator wrote no report" : judge(c, report) || (shape ? `report shape rejected: ${shape}` : null);
  rows.push(`| ${name} | ${c.verdict}${c.id ? " " + c.id : ""} | ${problem ? "MISMATCH: " + problem : "match"} |`);
  console.log(`${name}: ${problem ? "MISMATCH: " + problem : "match"}`);
}
const summary = ["| Case | Expected | Result |", "| --- | --- | --- |", ...rows].join("\n");
console.log("\n" + summary + `\n\nReports: ${OUT}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Validator self-test\n\n${summary}\n`);
process.exit(rows.some(r => r.includes("MISMATCH")) ? 1 : 0);
