# Let search engines list the passcode page and keep other bots out

- **Date:** Dec 23, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The passcode page at `/` can now be listed by search engines, with a title, description and canonical link and no cached copy, images or AI-training use. Everything else stays `noindex`. `robots.txt` now asks AI, scraper and SEO-tool crawlers to stay out entirely and slows the rest, and a one-address sitemap is added. WS-INV-8, WS-GT-1 and their tests are updated.
