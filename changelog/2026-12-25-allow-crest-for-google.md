# Let Google draw the crest on the passcode page

- **Date:** Dec 25, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Google's live test showed the passcode page with a broken crest picture, because robots.txt blocks /api/ and the crest is served from /api/crest. robots.txt now also allows that one exact address. The rest of /api/ stays closed, and the page's noindex and noimageindex settings are unchanged.
