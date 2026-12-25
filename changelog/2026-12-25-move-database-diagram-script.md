# Move the database diagram script out of docs

- **Date:** Dec 25, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

The script that draws the database diagram moved from `docs/erd/build.mjs` to `scripts/database-diagram.mjs`, next to the other tools that generate documents. The pictures stay in `docs/erd/`. The GitHub Action, its test and the README follow the new path.
