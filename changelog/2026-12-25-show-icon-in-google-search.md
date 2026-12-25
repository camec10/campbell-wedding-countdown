# Let Google show our icon beside the search result

- **Date:** Dec 25, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The site's robots.txt blocked everything under /api/, which includes the tab icon, so Google could not fetch it for the search result. robots.txt now allows the icon address alone, and the icon is made 192 px square (a multiple of 48, as Google asks) with its size declared in the page. The rest of /api/ stays closed to search engines.
