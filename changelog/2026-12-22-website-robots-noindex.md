# Let crawlers read the website's noindex instead of blocking them in robots.txt

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** PASS on GitHub

A Worker test now asserts the `x-robots-tag` header, and WS-PH-5 (photo route) also requires it. The Cloudflare setting that blocks AI-training crawlers is added to WS-INV-8 as a dashboard step for Cameron. `robots.txt` no longer says `Disallow: /`. Google can still list a blocked page's bare address because it never fetches the page and never sees `noindex`. Every page keeps the `noindex, nofollow` meta tag, the static files keep the `X-Robots-Tag` header from `_headers`, and every Worker response (`/api/*`) keeps its `x-robots-tag` header. WS-INV-8 and its test are updated.
