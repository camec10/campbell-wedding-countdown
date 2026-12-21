# Test the validator skip logic, build CHANGELOG.md after merges, post a SKIPPED verdict

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

Three free changes, no AI. (1) The skip decision in `validator-needed.mjs` is now a tested function (`test/validator-needed.test.mjs`). (2) A GitHub Action (`changelog.yml`) rebuilds `CHANGELOG.md` from `changelog/` after each merge to `main` and commits it with `GITHUB_TOKEN`; older rows moved to `changelog/legacy-table.md`. A future PR-required ruleset would need a bypass for the bot. (3) When the AI validator is skipped, the gate job posts a `VERDICT: SKIPPED` comment with the reason and changed files.
