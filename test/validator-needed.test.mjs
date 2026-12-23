// Unit tests for the validator skip logic and the change log builder (free, no AI).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { decide, skippedComment, specWithoutList, SPEC } from "../.github/scripts/validator-needed.mjs";
import { entryRow, build } from "../.github/scripts/build-changelog.mjs";

const spec = rows => `# Spec\n\ntext\n\n| Widget | Files in the repository |\n| --- | --- |\n${rows}\n\nmore text\n`;
const A = spec("| Countdown | widget/ |");
const B = spec("| Countdown | widget/ |\n| Tasks | tasks-widget/ |");
const reader = (base, head) => side => (side === "base" ? base : head);

test("skip: no files, change log only", () => {
  assert.equal(decide([], reader(A, A)).run, false);
  assert.equal(decide(["CHANGELOG.md"], reader(A, A)).run, false);
  assert.equal(decide(["changelog/2026-12-21-x.md", "CHANGELOG.md"], reader(A, A)).run, false);
});
test("skip: spec change that only edits the approved list", () => {
  const r = decide([SPEC, "changelog/2026-12-21-x.md"], reader(A, B));
  assert.equal(r.run, false);
  assert.match(r.reason, /approved widget list/);
});
test("run: spec change outside the approved list", () => {
  assert.equal(decide([SPEC], reader(A, A.replace("text", "new rule"))).run, true);
  assert.equal(decide([SPEC], reader(A, B.replace("more text", "other"))).run, true);
});
test("run: any other file, alone or with the change log", () => {
  for (const files of [["widget/widget.js"], ["test/spec.test.mjs", "changelog/2026-12-21-x.md"],
    ["README.md"], [SPEC, "widget/widget.js"], ["changelogs/x.md"]]) {
    assert.equal(decide(files, reader(A, A)).run, true, files.join());
  }
});
test("skip: validator PRs (agent, workflows, package.json, CLAUDE.md, approved list), with or without the change log", () => {
  for (const files of [[".claude/agents/spec-validator.md"], [".github/workflows/spec.yml"], [".github/scripts/separation.mjs", "changelog/x.md"],
    ["package.json"], ["test/validator-needed.test.mjs"], ["CLAUDE.md", "changelog/x.md"], [".claude/agents/spec-validator.md", ".github/validator-selftest/run.mjs"]]) {
    const r = decide(files, reader(A, A));
    assert.equal(r.run, false, files.join());
    assert.match(r.reason, /validator pull request/);
  }
  assert.equal(decide([SPEC, ".github/CODEOWNERS"], reader(A, B)).run, false);
});
test("run: a validator-side file mixed with a feature file or a non-list spec change", () => {
  assert.equal(decide([".github/workflows/spec.yml", "widget/widget.js"], reader(A, A)).run, true);
  assert.equal(decide([".claude/agents/spec-validator.md", "test/spec.test.mjs"], reader(A, A)).run, true);
  assert.equal(decide([SPEC, "package.json"], reader(A, A.replace("text", "new rule"))).run, true);
});
test("run: spec unreadable on either side is treated as needing the validator", () => {
  const boom = () => { throw new Error("missing"); };
  assert.equal(decide([SPEC], boom).run, true);
});
test("specWithoutList drops only the approved table rows", () => {
  assert.equal(specWithoutList(A), specWithoutList(B));
  assert.ok(specWithoutList(A).includes("more text"));
  assert.equal(specWithoutList("no table"), "no table");
});
test("SKIPPED comment starts with the verdict line and lists the files and reason", () => {
  const c = skippedComment("only the change log changed", ["CHANGELOG.md", "changelog/a.md"], "abcdef1234");
  assert.equal(c.split("\n")[0], "VERDICT: SKIPPED");
  assert.match(c, /abcdef1/);
  assert.match(c, /only the change log changed/);
  assert.match(c, /- `changelog\/a\.md`/);
});
test("changelog entry becomes one table row", () => {
  const row = entryRow("# Title\n\n- **Date:** Dec 1, 2026\n- **Widget version:** No widget change\n- **Validator result:** PASS\n\nSome | detail\nmore\n");
  assert.equal(row, "| Dec 1, 2026 | Title. Some \\| detail more | No widget change | PASS |");
});
test("builder renders every real entry file (CHANGELOG.md itself is rebuilt after merge, not in PRs)", () => {
  const out = build();
  const files = readdirSync("changelog").filter(f => /^\d{4}-\d{2}-\d{2}-.+\.md$/.test(f));
  assert.ok(files.length > 0);
  for (const f of files) {
    const title = readFileSync(`changelog/${f}`, "utf8").split("\n")[0].slice(2).trim();
    assert.ok(out.includes(title), `${f} missing from the built log`);
  }
});

test("the PR format test and the skills folder count as validator-side", () => {
  const r = decide([".github/scripts/pr-format.mjs", "test/pr-format.test.mjs", ".claude/skills/write-pr-description/SKILL.md", "CLAUDE.md"], reader(A, A));
  assert.equal(r.run, false);
});

test("skip: a change to a repo skill is a validator PR", () => {
  const r = decide([".claude/skills/run-spec-validator/SKILL.md", "changelog/2026-12-23-x.md"], reader(A, A));
  assert.equal(r.run, false);
  assert.match(r.reason, /validator pull request/);
});
