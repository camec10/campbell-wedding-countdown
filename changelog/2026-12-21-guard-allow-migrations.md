# Let the site guard allow structure-only D1 migrations

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

The WS-INV-3 site guard blocked every `.sql` file. It now allows `.sql` files directly in `site/worker/migrations/` (the D1 schema for the guest name lookup) and fails any line in them that inserts, updates, deletes or copies data, so guest names still cannot reach Git. Other `.sql` files stay blocked. Needed by the guest name lookup PR.
