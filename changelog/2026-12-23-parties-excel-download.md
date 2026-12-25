# Download the RSVP parties to Excel instead of CSV

- **Date:** Dec 23, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The admin Parties screen now has a "Download to Excel" link that gives a real .xlsx file with the same columns and rows as the old CSV, which is removed. Guest text is stored as text cells, so a name or note starting with `=`, `+`, `-` or `@` never runs as a formula.
