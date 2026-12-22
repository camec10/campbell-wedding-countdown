# Hide the Wedding Party page behind one switch

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

`SHOW_WEDDING_PARTY` in `site/pages.mjs` is now `false`: the page is out of the menu and not served, and the admin no longer shows its editor. The code and saved party data stay; setting the switch to `true` restores everything (WS-PG-12).
