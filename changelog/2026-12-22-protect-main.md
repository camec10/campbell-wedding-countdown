# Protect main with a ruleset

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (settings change; no code)

Cameron created the `Protect main` ruleset in the repository settings: pull requests are required, force pushes and deletions are blocked, and `test`, `site-guard`, `separation`, `npm-audit`, `analyze (javascript-typescript)` and `analyze (actions)` must pass. The changelog rebuild commits to `main` with the deploy key `changelog-bot`, which is on the ruleset's bypass list. Secret scanning, push protection, Dependabot alerts and the AI scans are switched on in the settings too. This entry also tests that a changelog-only PR merges and that the rebuild commit still lands.
