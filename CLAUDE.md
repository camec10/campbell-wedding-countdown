# Rules for agents working on this repo

- The live widget is the Claude artifact "Wedding Countdown" (slug 9224ff45-a0cd-4548-ac1f-f716665d6ef6). Update that artifact; never make a second widget. Keep `widget/` in this repo in sync with what is published.
- `docs/capability-spec.md` is the contract. Every widget change must be validated against it by a SEPARATE, fresh validator agent (`.claude/agents/spec-validator.md`) that sees only the spec and the candidate files, not the builder's reasoning. Nothing is published until it passes AND Cameron has merged the pull request; then publish from the files on `main`, never from a branch.
- Builders never act as the validator, never edit the validator or weaken tests to get a pass. Work on a branch. For every pull request, start a fresh `spec-validator` agent (never the builder) and post its report as a PR comment. Merge to `main` only when Spec checks are green and the latest validator comment on the current head is `VERDICT: PASS`. The validator does not run in GitHub Actions.
- Run `npm test` before and after any change. If a change deliberately alters a capability, update the spec row and its test in the same change.
- The spec's source of truth is the Claude Doc; re-export it here when it changes.
