# Add a database diagram to the README

- **Date:** Dec 23, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The README now shows a diagram of the D1 database: the RSVP tables, the website support tables, and the four older tables that are kept but unused. It comes in a light and a dark picture. `docs/erd/build.mjs` reads the migrations to draw them, so the tables and columns always match the database.
