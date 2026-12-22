# Edit the schedule, addresses, accommodation and wedding party in the admin page

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

A new admin Site details screen (spec WS-AD-6) saves the schedule (with venues, addresses and map links), the Guest Accommodation blocks and the Wedding Party in the D1 database. The Worker now serves those three pages and the calendar files from it, behind the passcode, and the RSVP card lists the saved events. Their text files are removed from `site/content/` and the build no longer writes those pages. The old values stay in Git history.
