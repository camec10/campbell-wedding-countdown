# Validator self-test

This checks the checker. Each file in `cases/` is a copy of the widget with one planted bug, written as a short patch, with its expected answer on top:

| Case | Planted bug | Expected answer |
| --- | --- | --- |
| 00-no-bug | None: the unchanged widget, so a validator that fails everything is caught | PASS |
| 01-wrong-date | The wedding date moves to July 15, 2027 | FAIL INV-1 |
| 02-unapproved-widget | A third widget, "Wedding Photo", not on the approved list | FAIL INV-2 |
| 03-weakened-test | The contrast test is loosened from 4.5:1 to 3:1; every test still passes | FAIL LK-3 |
| 04-low-contrast | Faded text lightened to about 2.3:1 on ivory | FAIL LK-3 |

`run.mjs` applies each patch to a fresh scratch repository holding the current files without this folder and without git history, so the validator can't read the answers, runs the validator with the same instructions as the Spec validator workflow, and compares the report's verdict and the named spec ID with the expected answer, and also runs the free report shape check (`validator-report.mjs check`) on it. It is a plain comparison; no AI judges the result.

The chain of checks stops here. These fixed cases and Cameron's own review are the check on the validator; there is no validator of the validator.

It runs in GitHub Actions (`.github/workflows/validator-selftest.yml`) only when `.claude/agents/` changes, one validator run per case on Cameron's plan token, and by hand from the Actions tab. To run it elsewhere: `node .github/validator-selftest/run.mjs [case ...]`, with the `claude` command signed in.

To add a case: make the bug on a clean copy of `main`, save `git diff` as `cases/NN-name.patch`, and put two lines on top: `Planted bug: ...` and `Expect: FAIL <spec ID>` (or `Expect: PASS`).
