# Stop deploying the website to Cloudflare Pages

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

Removes `deploy-site.yml`. The Worker deploy now builds and serves the pages itself, so nothing should create, update or re-create the Cloudflare Pages project or attach the domain to it (that workflow would have brought the `pages.dev` address back after Cameron deletes the project). Merge before the feature pull request that makes the Worker serve the pages as its own assets.
