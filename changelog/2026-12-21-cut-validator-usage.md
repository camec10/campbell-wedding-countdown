# Cut validator usage in CI

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

Three changes to reduce plan usage. (1) The validator self-test runs only when the validator agent (`.claude/agents/`) changes, or by hand, not on every workflow or self-test edit. (2) The change log moves to one file per pull request in `changelog/`, so open pull requests stop conflicting on `CHANGELOG.md`; the validator now looks for the spec change named in `CHANGELOG.md` or a `changelog/` file. (3) The AI validator is skipped on pull requests that change only the change log and/or the spec's approved widget list (`.github/scripts/validator-needed.mjs`); the free Spec checks still run.
