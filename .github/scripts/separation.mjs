// Fails a pull request that mixes a feature change with a validator change.
// Usage: node .github/scripts/separation.mjs <base-sha> <head-sha>
//
// Feature files: assets/, site/ (the Wedding Website, not a widget), any folder on the spec's approved
//   widget list (at base or head), and any widget.js or widget.json anywhere. A feature PR may also
//   change the spec rows and tests it deliberately alters.
// Validator-side files: the validator (.claude/agents/), the repo skills (.claude/skills/), everything in .github/ (workflows,
//   CODEOWNERS, this script), package.json, and the spec's approved widget list.
// A validator PR therefore cannot touch site/ or the widgets, and a feature PR cannot touch the judge.
// Neither: CHANGELOG.md, changelog/, the rest of the spec, README.md and CLAUDE.md, so a changelog/ entry may be
//   added in either kind of pull request.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Which side a changed file is on, given the approved widget folders.
export const isFeatureFile = (f, widgetFolders = []) =>
  f.startsWith("assets/") || f.startsWith("site/") ||
  /(^|\/)widget\.(js|json)$/.test(f) ||
  widgetFolders.some(d => f.startsWith(`${d}/`));
export const isRuleFile = f =>
  f.startsWith(".claude/agents/") || f.startsWith(".claude/skills/") || f.startsWith(".github/") || f === "package.json";

if (process.argv[1] === fileURLToPath(import.meta.url)) main();

function main() {
const [base, head] = process.argv.slice(2);
if (!base || !head) { console.error("usage: separation.mjs <base> <head>"); process.exit(2); }
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const SPEC = "docs/capability-spec.md";
const HEADER = "| Widget | Files in the repository |";

// The approved widget table, as text, at a given commit ("" if the spec or table is missing).
function approvedTable(rev) {
  let spec;
  try { spec = git("show", `${rev}:${SPEC}`).split("\n"); } catch { return ""; }
  const start = spec.findIndex(l => l.startsWith(HEADER));
  if (start < 0) return "";
  const rows = [];
  for (const l of spec.slice(start)) { if (!l.startsWith("|")) break; rows.push(l.trim()); }
  return rows.join("\n");
}
const folders = table => table.split("\n").slice(2)
  .map(l => (l.split("|")[2] || "").trim().replace(/\/$/, "")).filter(Boolean);

const mergeBase = git("merge-base", base, head).trim();
const changed = git("diff", "--name-only", `${mergeBase}..${head}`).split("\n").filter(Boolean);
const baseTable = approvedTable(mergeBase), headTable = approvedTable(head);
const widgetFolders = new Set([...folders(baseTable), ...folders(headTable)]);

const widget = changed.filter(f => isFeatureFile(f, [...widgetFolders]));
const rule = changed.filter(isRuleFile);
if (baseTable !== headTable) rule.push(`${SPEC} (approved widget list)`);

if (widget.length && rule.length) {
  console.log("::error::This pull request changes feature files (widgets, site/, assets/) and validator-side files together. Split it into a feature PR and a validator PR.");
  console.log("Feature files:\n" + widget.map(f => `  ${f}`).join("\n"));
  console.log("Validator-side files:\n" + rule.map(f => `  ${f}`).join("\n"));
  process.exit(1);
}
console.log(`OK: ${widget.length ? "feature change" : rule.length ? "validator change" : "neither feature nor validator-side files"}, no mix.`);
}
