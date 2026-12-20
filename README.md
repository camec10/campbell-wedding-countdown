# Campbell wedding countdown

Wedding Countdown Claude iOS widget for our wedding: the iPhone Home and Lock Screen widget that counts down to Wednesday, July 14, 2027, then counts the days married.

- `widget/widget.js`, `widget/widget.json`: the widget source, copied from the live Claude widget artifact ("Wedding Countdown").
- `docs/capability-spec.md`: every capability the widget has, each with an ID and a pass condition. Exported from the Claude Doc "Wedding countdown widget capability spec".
- `test/spec.test.mjs`: automated checks for the spec, named by spec ID. `test/runtime.mjs` is a small stand-in for the widget runtime so the checks run with plain Node.

## Running the checks

```sh
npm test   # Node 20 or later, no dependencies
```

They also run on every push and pull request (`.github/workflows/spec.yml`).

Covered automatically: INV-1, 3, 4, 5, 6; SM, MD, LG, XL, IP, LS, MS; TM-1 to TM-8; LK-1 to 4; AX-1, 2.
Not covered here: INV-2 (one artifact, checked when publishing), INV-7 (the widget skill's own `check.mjs`), and LK-3 only as a WCAG approximation of the checker's contrast rules.

## Changing the widget

Work on a branch and open a pull request to `main`.

- **Spec checks** (`.github/workflows/spec.yml`) run the deterministic tests in GitHub Actions on every push and pull request. No key or secret is needed.
- **Spec validator** (`.github/workflows/spec-validator.yml`) runs the independent validator agent in `.claude/agents/spec-validator.md` on Cameron's Claude plan (repository secret `CLAUDE_CODE_OAUTH_TOKEN`, made with `claude setup-token`). It sees only the spec, the candidate files, the tests and the diff, never the builder's notes. It renders every size on every test date and checks each spec ID, the items the tests can't (INV-2, INV-7, contrast), wording and layout, tests that were weakened or deleted, and new behavior with no spec row. It posts its report, starting `VERDICT: PASS` or `VERDICT: FAIL`, as a PR comment, and the check fails on FAIL.
  - It runs only on `pull_request` to `main` (never `pull_request_target`), only for branches in this repository (forks are skipped and never get the secret), only for PRs opened by the repository owner, and not on drafts. It refuses a PR that commits its own `spec-validation.md`, and posts a verdict only when the validator itself finished. A new push cancels the older run.
  - The same agent can also run from the Claude project that maintains this widget, as a backup, and posts its report the same way.

A pull request merges only when Spec checks are green and the latest validator comment on its current head says `VERDICT: PASS`. Changes to the spec, the tests, the validator or the workflows also need Cameron's review (`.github/CODEOWNERS`).

To see what a size draws: `TZ=America/New_York node test/render.mjs medium 2027-07-14`.

The order for every change:

1. The builder changes the widget, updates any spec rows the change deliberately alters (and their tests), and gets `npm test` and the widget skill's checker clean.
2. A fresh spec validator reviews the pull request and posts its verdict. Failures go back to the builder; after a fix a new validator runs again on the new head.
3. Cameron reviews and merges the pull request.
4. Only then is the same artifact republished, from the files on `main`, and the published version recorded in the spec's change log.

Nothing reaches the live widget before the merge.
