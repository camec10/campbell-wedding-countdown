# Serve the website pages from the Worker itself and close the pages.dev address

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The Worker now serves the built pages as its own static assets, with every request going through the passcode gate first, instead of fetching them from Cloudflare Pages. This ends the need for a Pages address (and for a Cloudflare Access policy on it, which had broken the live site). Spec WS-INV-2, WS-GT-1 and WS-CK-3 updated. Needs the two workflow pull requests merged first: the one that builds `site/dist` in the Worker deploy, and the one that removes the Pages deploy workflow.
