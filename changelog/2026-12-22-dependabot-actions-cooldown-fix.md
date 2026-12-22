# Fix the Dependabot cooldown for GitHub Actions

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

Dependabot rejects `semver-major-days`, `semver-minor-days` and `semver-patch-days` for the `github-actions` ecosystem and marked `.github/dependabot.yml` invalid. The GitHub Actions cooldown is now a single `default-days: 7` (the more cautious of the earlier values). The npm cooldown is unchanged.
