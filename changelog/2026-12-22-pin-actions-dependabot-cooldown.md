# Pin GitHub Actions to commit hashes and add a Dependabot cooldown

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

Every `uses:` in `.github/workflows/` now names a full commit hash with the version in a trailing comment, at the versions already in use (no version change). `dependabot.yml` adds a cooldown (7 days for major, 3 for minor and patch) so a new release is not proposed the day it appears. No auto-merge.
