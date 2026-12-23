# Record that Cloudflare's AI-training block is off so Google can read the site

- **Date:** Dec 23, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Cloudflare's "Block AI training crawlers" setting also blocked Googlebot, so Google could not read the sitemap (403). Cameron set Training to Allow. WS-INV-8 now says so and says that `robots.txt` and the `noai` tags keep the named AI crawlers out. No code change.
