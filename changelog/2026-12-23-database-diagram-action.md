# Redraw the database diagram automatically after a merge

- **Date:** Dec 23, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

A new workflow, `database-diagram.yml`, redraws the README's database diagram from the migrations after every merge to `main` that changes a migration or the drawing script, and commits the new pictures to `main`.
