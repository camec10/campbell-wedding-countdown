# Remove the four old RSVP tables from the website database

- **Date:** Dec 25, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

A new migration drops `guest_answers`, `guest_spellings`, `response_history` and `responses`, which nothing has read since the party sign-up. The admin "delete party" no longer touches them, and the README and database diagram no longer show them.

The spec's RSVP introduction, WS-RS-6 and WS-RS-11 now say the four tables were dropped by migration 0009 (the only migration that deletes anything).
