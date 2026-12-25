# Fix the clear background of the bookmark icon

- **Date:** Dec 23, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The clear-background icon for browser tabs and bookmarks was refused by Cloudflare, so the site sent the full-size crest instead. It now asks for the clear background in the form Cloudflare accepts, tries the white version first if that fails, and logs a failure so it can be seen.
