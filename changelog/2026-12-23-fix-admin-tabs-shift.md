# Keep the admin tabs in the same place on every admin screen

- **Date:** Dec 23, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

On a desktop, a long admin screen showed a scrollbar and a short one did not, so the title and the tabs sat about 8 px further left on the long ones. The room for the scrollbar is now always kept on admin screens, so the tabs and title do not move between screens. Phones were not affected by this.

The phone layout of the tab bar from the earlier restyle also moved the tabs on most phones. The plain row now stays as it was on phones from 370 px to 480 px wide; only the narrowest phones and tablets use an even grid, so no tab is ever alone on a row. The seventh tab (Sign out) itself moves the other tabs, because the row is centered.
