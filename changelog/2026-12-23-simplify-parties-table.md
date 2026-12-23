# Simplify the admin Parties table

- **Date:** Dec 23, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The Parties screen now shows two tables: one row per party (a label like “1 · Sam Rivera”, guest count, attending, shuttle, email, last change, Reopen and Delete) and one row per guest, grouped by party (name, party, steak, dietary note). Guests of a party that is not attending are marked, so an empty steak cell never looks like a missing answer. On a phone each party is a short card and each guest one or two short lines, so nothing scrolls sideways. The information shown is unchanged. Tapping a party filters the Guests table to it (and opens its guests inside its card on a phone). The screen has a softer look: tiles for the totals, Yes/No tags, pale-gold hover and selected rows, and Reopen and Delete behind a small Manage control. The Reopen explanation now sits inside each Manage panel, and the download is a small button on the Parties heading row. On a phone the full Guests list starts folded behind a "Show all guests" button, and tapping a party opens its guests inside its card. Its buttons match the rest of the site: Download to Excel is the small dark button, and Manage and Show all guests are the same button outlined.
