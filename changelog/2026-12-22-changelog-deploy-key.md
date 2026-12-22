# Let the changelog rebuild push to a protected main with a deploy key

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

`.github/workflows/changelog.yml` now checks out with the secret `CHANGELOG_DEPLOY_KEY` (an SSH deploy key) so its commit of `CHANGELOG.md` can bypass a branch ruleset that requires pull requests; the built-in `GITHUB_TOKEN` cannot be put on a bypass list. With the secret unset it behaves as before. Nothing else changes.
