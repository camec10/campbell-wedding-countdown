# Replace the guest-list RSVP with a party sign-up

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Guests now register their own party on the RSVP page: one email for the party, and for each guest a name, a steak temperature and optional dietary restrictions. A party is found again by any guest's full name or by its email address, and can be edited until the deadline. The couple no longer enter a guest list or track who has not replied; the admin Guests screen, CSV import, alternate spellings and the attending / not attending answer are gone, and the admin Responses screen becomes a Parties screen (totals, steak counts, CSV, reopen, delete). Migration 0003 only adds columns and a history table; the earlier tables stay, unused, so nothing saved is lost. No emails are sent yet (WS-RS-9, WS-RS-10). Spec rows WS-RS-1 to 12, WS-AD-2 to 5 and related rows are rewritten.
