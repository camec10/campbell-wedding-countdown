# Home carousel no longer jumps back to the first photo when scrolling the page

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Phones fire a resize when the address bar slides away while scrolling; the carousel treated that as a new layout and restarted. It now ignores resizes where the width is unchanged, and on a real width change (turning the phone) keeps the same photo in view.
