# Space out the admin menu links

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The Guests, Responses and Settings links at the top of the admin screens ran together on a phone. They are now laid out in a row with a gap that wraps on narrow screens, and the current page is underlined more clearly. No behaviour change.

The stylesheet and scripts were cached on phones for four hours, so a visitor could see a new admin screen with an old stylesheet (unstyled boxes and links running together). Pages now serve `.css` and `.js` files with `Cache-Control: no-cache`, so the browser checks for a newer copy on every visit (a quick check that costs no download when nothing changed). Fonts stay cached for a year.
