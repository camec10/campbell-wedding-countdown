// Builds CHANGELOG.md from changelog/*.md (one file per pull request).
// Usage: node .github/scripts/build-changelog.mjs [--check]
// Rows written before changelog/ existed live in changelog/legacy-table.md and come first; then one
// row per entry file, oldest first (file names start with the date). --check exits 1 if CHANGELOG.md
// is out of date instead of writing it.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const INTRO = `# Change log

**This file is generated** from the files in \`changelog/\` by \`.github/scripts/build-changelog.mjs\`; a GitHub Action rebuilds it after every merge to \`main\`. Don't edit it: add a file to \`changelog/\` instead (see \`changelog/README.md\`). Every change to the widgets, the capability spec (\`docs/capability-spec.md\`) or the validator gets an entry in the same pull request. After a widget is republished from \`main\`, its published version is added to its entry.

| Date | Change | Widget version | Validator result |
| --- | --- | --- | --- |
`;

const cell = s => s.replace(/\s*\n\s*/g, " ").replace(/\|/g, "\\|").trim();

// Parse one entry file into a table row.
export function entryRow(text) {
  const lines = text.split("\n");
  const title = (lines.find(l => l.startsWith("# ")) || "# (untitled)").slice(2).trim();
  const field = name => {
    const m = text.match(new RegExp(`^- \\*\\*${name}:\\*\\*\\s*(.*)$`, "m"));
    return m ? m[1].trim() : "";
  };
  const lastField = lines.map(l => /^- \*\*[^*]+:\*\*/.test(l)).lastIndexOf(true);
  const detail = lines.slice(lastField + 1).join("\n").trim();
  const change = detail ? `${title}. ${detail}` : title;
  return `| ${cell(field("Date"))} | ${cell(change)} | ${cell(field("Widget version"))} | ${cell(field("Validator result"))} |`;
}

export function build(dir = "changelog") {
  const legacy = readFileSync(`${dir}/legacy-table.md`, "utf8").trim();
  const files = readdirSync(dir).filter(f => /^\d{4}-\d{2}-\d{2}-.+\.md$/.test(f)).sort();
  const rows = files.map(f => entryRow(readFileSync(`${dir}/${f}`, "utf8")));
  return `${INTRO}${legacy}\n${rows.join("\n")}${rows.length ? "\n" : ""}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = build();
  if (process.argv.includes("--check")) {
    if (readFileSync("CHANGELOG.md", "utf8") !== out) { console.error("CHANGELOG.md is out of date; run build-changelog.mjs"); process.exit(1); }
  } else writeFileSync("CHANGELOG.md", out);
}
