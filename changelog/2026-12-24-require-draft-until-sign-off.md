# Require pull requests to stay drafts until the author signs off

- **Date:** Dec 24, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

CLAUDE.md and the PR-writing and validator skills now say every PR opens as a draft, and is marked ready only when the feature is finished. After a failed validation it goes back to draft until all fixes are in.

The building agent decides when the feature is ready and marks the PR ready itself; Cameron's part is the merge.
