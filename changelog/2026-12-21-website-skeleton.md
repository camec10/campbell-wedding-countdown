# Add the Wedding Website skeleton (site/)

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Step 1 of the website build plan: a dependency-free static build (`node site/build.mjs` writes `site/dist/`) with the shared layout (script site title, nav row of the eight pages with the current page underlined, footer), base styles (white ground, #3E3E3E, self-hosted Great Vibes and Libre Baskerville with their licenses), a menu button below 900px, placeholder pages, a friendly 404, `noindex` in every page, in `robots.txt` and in `_headers`. No photos, guest data or contact details. Tests in `test/site.test.mjs`. The Cloudflare Pages deploy workflow arrives in a separate validator PR, because it lives in `.github/`.
