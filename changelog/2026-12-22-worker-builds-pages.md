# Build the website pages in the Worker deploy so the Worker can serve them itself

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

The Worker deploy workflow now builds `site/dist` before deploying and redeploys on any change under `site/`. Nothing else changes yet: the next (feature) pull request makes the Worker serve those files as static assets, so the Cloudflare Pages address is no longer needed. This one must merge first, because that Worker needs `site/dist` to exist at deploy time.
