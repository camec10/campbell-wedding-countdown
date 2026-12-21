# Deploy the website to Cloudflare Pages from main

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

Adds `.github/workflows/deploy-site.yml` (WS-CK-3, WS-INV-2). After a merge to `main` that touches `site/` (or the workflow), it runs `npm test`, builds `site/dist`, creates the Cloudflare Pages project `campbell-wedding` if needed, deploys it, and attaches the custom domain thecampbellwedding2027.com (a warning, not a failure, if Cloudflare refuses). It uses the repository secrets CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID and never runs on pull requests, so no PR code sees the token. Does nothing until `site/build.mjs` exists on `main`.
