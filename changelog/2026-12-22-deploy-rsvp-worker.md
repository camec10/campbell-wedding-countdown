# Deploy the RSVP Worker (D1 database, migrations, VISITOR_SALT, /api/* route) from main

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

Adds `.github/workflows/deploy-worker.yml`. On a merge to `main` that touches `site/worker/`, it creates the D1 database `campbell-wedding` if missing, applies migrations, deploys the Worker on `thecampbellwedding2027.com/api/*`, generates `VISITOR_SALT` as a Worker secret only if none exists, and checks that `POST /api/lookup` answers. The database id is substituted in CI only; `wrangler.toml` keeps its placeholder, so no `site/` file changes.
