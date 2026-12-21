# Add the guest name lookup groundwork (D1 schema, Worker API, rate limiting)

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Step 3 of the website build plan. Adds `site/worker/`: a D1 migration for parties, guests, alternate spellings and lookup attempts; exact-match name folding (case, accents, spaces); the rate-limit rules from WS-RS-1 (10 a minute, 30 failures an hour then a one-hour pause, 300 an hour site-wide) counted in D1 against a salted hash of the visitor; and `POST /api/lookup`. New spec row WS-RS-11. Tests in `test/lookup.test.mjs` use made-up names only. Not deployed yet: binding the D1 database and deploying the Worker need workflow changes, which come in a separate validator PR.
