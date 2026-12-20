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

Work on a branch and open a pull request to `main`. Two checks run on it:

- **Spec checks** (`.github/workflows/spec.yml`): the deterministic tests, on every push.
- **Spec validator** (`.github/workflows/spec-validator.yml`): the independent validator agent in `.claude/agents/spec-validator.md`. It sees only the spec, the candidate files, the tests and the diff, never the builder's notes. It renders every size on every test date, checks each spec ID, the items the tests can't (INV-2, INV-7, contrast), wording and layout, tests that were weakened or deleted, and new behavior with no spec row. It writes `VERDICT: PASS` or `FAIL`, and the check fails on FAIL. It needs the repository secret `ANTHROPIC_API_KEY`.

Changes to the spec, the tests, the validator or the workflows need Cameron's review (`.github/CODEOWNERS`).

In a Claude session, run the validator as the `spec-validator` subagent in a fresh context, before publishing the artifact. To see what a size draws: `TZ=America/New_York node test/render.mjs medium 2027-07-14`.

The order for every change:

1. The builder changes the widget, updates any spec rows the change deliberately alters (and their tests), and gets `npm test` and the widget skill's checker clean.
2. The spec validator passes it. Failures go back to the builder; after a fix a fresh validator runs again.
3. Only then is the same artifact republished, the pull request merged, and a line added to the spec's change log.
