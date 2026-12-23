# Make the diagram and change log Actions retry when main moves

- **Date:** Dec 23, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

The database diagram Action failed after #118 merged because the change log Action pushed to `main` a moment earlier. Both Actions now update to the newest `main` and push again, up to five times. This also redraws the diagram with #118's `attending` and `shuttle` columns.
