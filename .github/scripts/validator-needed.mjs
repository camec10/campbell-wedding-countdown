// Decides whether the AI spec validator needs to run on a pull request.
// Usage: node .github/scripts/validator-needed.mjs <base-sha> <head-sha>
// Prints `run=false` (and a reason) when the pull request changes only the change log
// (CHANGELOG.md, changelog/), the spec's approved widget list, and/or validator-side files
// (a validator PR: .claude/agents/, .claude/skills/, .github/, package.json, CLAUDE.md, test/validator-needed.test.mjs, test/site-guard.test.mjs, test/validator-report.test.mjs, test/pr-format.test.mjs); otherwise `run=true`.
// The regular validator would only be judging its own rules on a validator PR, so it is skipped there;
// the self-test (validator-selftest.yml) covers changes to the agent file and Cameron reviews the PR.
// With $GITHUB_OUTPUT set, it also writes `run=...` there. With $VERDICT_FILE set and the validator
// skipped, it writes a "VERDICT: SKIPPED" comment body (reason and changed files) to that path.
// The free tests still run either way. The decision itself is `decide()`, unit-tested in
// test/validator-needed.test.mjs.
import { execFileSync } from "node:child_process";
import { appendFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const SPEC = "docs/capability-spec.md";
export const HEADER = "| Widget | Files in the repository |";
export const isLog = f => f === "CHANGELOG.md" || f.startsWith("changelog/");
export const isValidatorSide = f =>
  f.startsWith(".claude/agents/") || f.startsWith(".claude/skills/") || f.startsWith(".github/") || f === "package.json" || f === "CLAUDE.md" || f === "test/validator-needed.test.mjs" || f === "test/site-guard.test.mjs" || f === "test/validator-report.test.mjs" || f === "test/pr-format.test.mjs";

// The spec text with the approved widget table's rows removed.
export function specWithoutList(text) {
  const lines = text.split("\n");
  const start = lines.findIndex(l => l.startsWith(HEADER));
  if (start < 0) return lines.join("\n");
  let end = start;
  while (end < lines.length && lines[end].startsWith("|")) end++;
  return [...lines.slice(0, start), ...lines.slice(end)].join("\n");
}

// changed: file paths. readSpec(side): the spec text at "base" or "head" (may throw).
// Returns { run, reason }.
export function decide(changed, readSpec) {
  if (changed.length === 0) return { run: false, reason: "no files changed" };
  const rest = changed.filter(f => !isLog(f));
  if (rest.length === 0) return { run: false, reason: "only the change log changed" };
  const other = rest.filter(f => !isValidatorSide(f));
  if (other.length === 1 && other[0] === SPEC) {
    try {
      if (specWithoutList(readSpec("base")) !== specWithoutList(readSpec("head"))) return { run: true, reason: "" };
    } catch { return { run: true, reason: "" }; } // spec missing on one side: be safe and run the validator
  } else if (other.length > 0) return { run: true, reason: "" };
  if (rest.some(isValidatorSide)) {
    return { run: false, reason: "validator pull request (the validator does not judge its own rules; the self-test covers the agent file and Cameron reviews it)" };
  }
  return { run: false, reason: "only the change log and/or the approved widget list changed" };
}

export function skippedComment(reason, changed, sha) {
  return [
    "VERDICT: SKIPPED",
    "",
    `The AI spec validator did not run on head \`${String(sha).slice(0, 7)}\`: ${reason}. The free Spec checks still run.`,
    "",
    "Files changed:",
    ...changed.map(f => `- \`${f}\``),
    "",
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [base, head] = process.argv.slice(2);
  if (!base || !head) { console.error("usage: validator-needed.mjs <base> <head>"); process.exit(2); }
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
  const mergeBase = git("merge-base", base, head).trim();
  const changed = git("diff", "--name-only", `${mergeBase}..${head}`).split("\n").filter(Boolean);
  const { run, reason } = decide(changed, side => git("show", `${side === "base" ? mergeBase : head}:${SPEC}`));
  console.log(run ? "AI validator needed." : `AI validator skipped: ${reason}.`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `run=${run}\nreason=${reason}\n`);
  if (!run && process.env.VERDICT_FILE) writeFileSync(process.env.VERDICT_FILE, skippedComment(reason, changed, head));
}
