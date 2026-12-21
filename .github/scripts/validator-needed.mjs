// Decides whether the AI spec validator needs to run on a pull request.
// Usage: node .github/scripts/validator-needed.mjs <base-sha> <head-sha>
// Prints `run=false` (and a reason) when the pull request changes only the change log
// (CHANGELOG.md, changelog/) and/or the spec's approved widget list; otherwise `run=true`.
// With $GITHUB_OUTPUT set, it also writes `run=...` there. The free tests still run either way.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";

const [base, head] = process.argv.slice(2);
if (!base || !head) { console.error("usage: validator-needed.mjs <base> <head>"); process.exit(2); }
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const SPEC = "docs/capability-spec.md";
const HEADER = "| Widget | Files in the repository |";

// The spec with the approved widget table's rows removed, at a given commit.
function specWithoutList(rev) {
  const lines = git("show", `${rev}:${SPEC}`).split("\n");
  const start = lines.findIndex(l => l.startsWith(HEADER));
  if (start < 0) return lines.join("\n");
  let end = start;
  while (end < lines.length && lines[end].startsWith("|")) end++;
  return [...lines.slice(0, start), ...lines.slice(end)].join("\n");
}

const mergeBase = git("merge-base", base, head).trim();
const changed = git("diff", "--name-only", `${mergeBase}..${head}`).split("\n").filter(Boolean);
const isLog = f => f === "CHANGELOG.md" || f.startsWith("changelog/");
const rest = changed.filter(f => !isLog(f));

let run = true, reason = "";
if (changed.length === 0) { run = false; reason = "no files changed"; }
else if (rest.length === 0) { run = false; reason = "only the change log changed"; }
else if (rest.length === 1 && rest[0] === SPEC) {
  try {
    if (specWithoutList(mergeBase) === specWithoutList(head)) {
      run = false; reason = "only the change log and/or the approved widget list changed";
    }
  } catch { /* spec missing on one side: be safe and run the validator */ }
}
console.log(run ? "AI validator needed." : `AI validator skipped: ${reason}.`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `run=${run}\nreason=${reason}\n`);
