# Add CodeQL scanning, Dependabot and an npm audit check

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

Adds `.github/workflows/codeql.yml` (CodeQL for JavaScript and for the workflows themselves, on pull requests, on `main` and weekly), `.github/workflows/audit.yml` (`npm audit` for every `package-lock.json`; passes while the repository has none) and `.github/dependabot.yml` (weekly updates for GitHub Actions and npm). No secrets are used and nothing runs with the pull request's code and a token together. Cameron still switches on secret scanning, push protection, Dependabot alerts and branch protection in the repository settings.
