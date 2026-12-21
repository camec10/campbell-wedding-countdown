# Change log

Every change to the widgets, the capability spec (`docs/capability-spec.md`) or the validator gets a row here, in the same pull request. Every deliberate spec change is named in a row here. After a widget is republished from `main`, its published version is added to its row.

This file may change in either kind of pull request (feature or validator).

| Date | Change | Widget version | Validator result |
| --- | --- | --- | --- |
| Dec 20, 2026 | Spec written from the live widget (baseline) | 1797785173-9387 | 40 of 40 pass after 7 spec wording fixes (no widget faults) |
| Dec 20, 2026 | Light-mode faded text (past milestones, weekday letters) darkened from #2A24269E to #2A2426A8 to meet 4.5:1 (was 4.29:1). SM-2 states the heart color per mode. LK-3 now covers gray and faded text, and its test checks every text color | 1797794952-a3a1 | 40 of 40 pass (second run; the first failed on a missing change log entry, now fixed) |
| Dec 20, 2026 | Process: the widget is published only after Cameron merges the pull request, from the files on main (the previous change was published before its merge). The validator also sees the tests and the diff, and runs in GitHub Actions on Cameron’s plan token. TM-7 and LK-4 wording scoped to the sizes they cover | No widget change | Validated with PR 1 |
| Dec 20, 2026 | Couple’s Florence photo added in the arch (new PH-1). INV-4 now allows one image host. The count in the Large, XL and iPad arch drops from 48pt to 34pt so the photo shows | 1797810991-a806 (from main, after PR 3 merged) | PASS on GitHub, all IDs (INV-7 passed in the builder check) |
| Dec 21, 2026 | Approved widget list: a second, matching Wedding Tasks widget (tasks-widget/) joins Wedding Countdown, because a widget with a connector can’t load the photo. INV-2 now allows only the widgets on the approved list, and its test reads that list from this spec. The validator covers every listed widget and fails a change that edits a widget and the validator together | No widget change | See the pull request |
| Dec 21, 2026 | `CHANGELOG.md` added as the project’s change log, which either kind of pull request may change. The validator now checks that a spec change is named in a row of this file. The spec’s own Change log still holds the same rows until a follow-up change moves it here | No widget change | Cameron reviews (validator PR) |
| Dec 21, 2026 | The repository’s `docs/capability-spec.md` is now the source of truth; the Claude Doc of the same name is a retired copy. The spec’s Change log section is removed (its rows already live in this file), step 5 of the Validation process now points here, and CLAUDE.md and the README say the same | No widget change | See the pull request |
| Dec 21, 2026 | Validator: when a test is weakened, the spec ID it covers is marked FAIL in the results table, not only mentioned in Findings, so the self-test’s weakened-test case (LK-3) has one unambiguous answer | No widget change | Cameron reviews (validator PR) |
| Dec 21, 2026 | Validator and its planted-bug self-test switched from Opus to Sonnet to reduce usage (`spec-validator.md`, `spec-validator.yml`, `validator-selftest/run.mjs`). All five self-test cases passed at the new model (PR 11) | No widget change | Cameron reviewed and merged PR 11 (validator PR) |
