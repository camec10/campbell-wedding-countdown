---
name: run-spec-validator
description: Run the spec validator on a pull request and write its report the same way every time. Use when a session must run or post a validator report itself (the Actions run failed or can't run), or before judging a validator report.
---

# Run the spec validator

The scripts enforce this; this file is only the order of steps. If it and a script disagree, the script wins.

1. **Fresh agent.** Start a new `spec-validator` agent (model: sonnet) that has not seen the builder's work. Never validate your own change. Give it the head and base commits, nothing about why the change was made.
2. **Scope.** Make the list of IDs it must cover:
   `node .github/scripts/validator-report.mjs scope <base-sha> <head-sha> > spec-validation-scope.md`
3. **Run.** The agent follows `.claude/agents/spec-validator.md` (its Scope and Output sections define the table, the four result words and one row per ID). It writes `spec-validation.md`.
4. **Check the shape.** `node .github/scripts/validator-report.mjs check spec-validation.md spec-validation-scope.md`. If it prints problems, send them back to the same agent to fix; do not edit the report yourself, and do not post it until the check passes.
5. **Post.** Post the report unchanged as a PR comment, starting with the head commit it covers. A note without the table is not a verdict. Say when it was run here and not in Actions, and that INV-7 (`check.mjs`) is NOT RUN unless you ran it.
6. **Never commit** `spec-validation.md` or `spec-validation-scope.md`.

Only run the validator on a PR that its author has marked ready (it stays a draft until sign-off, CLAUDE.md "Draft until sign-off"). After a FAIL, the PR goes back to draft until every fix is in.

Merge rule (CLAUDE.md): a feature PR merges only when Spec checks are green and the latest comment on the current head is `VERDICT: PASS`. A comment starting `VERDICT: REJECTED` or `VERDICT: SKIPPED` is not a pass. Validator PRs get the self-test instead and Cameron's review.
