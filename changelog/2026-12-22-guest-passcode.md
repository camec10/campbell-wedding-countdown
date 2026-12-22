# Put the wedding website behind a guest passcode set in the admin page

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The Worker now fronts every address on the domain and shows only a passcode page until a guest enters the passcode (spec WS-GT-1 to WS-GT-8). The passcode is saved from a new admin Passcode screen as a salted hash in D1, never in Git. Replaces the "open site" rule (WS-INV-4).
