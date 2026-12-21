# Teach the validator rules about the website (site/)

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

Prepares the rules before any `site/` code arrives. The separation check now counts `site/` as feature code, so a feature PR may hold site code plus the spec rows and tests it changes, and a validator PR cannot touch `site/`. New free CI job `site-guard` (`.github/scripts/site-guard.mjs`) fails a PR that adds a guest-list or export file, a `.env` file, or a phone number, email address or token-looking line under `site/` (WS-INV-3); made-up data (reserved email domains, 555-01xx numbers, `site/sample/`) is allowed. CLAUDE.md and the `spec-validator` agent now know the Wedding Website section and its WS rows. Unit tests in `test/site-guard.test.mjs`.
