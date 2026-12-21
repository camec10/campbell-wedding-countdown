# Add website security rows (WS-SC-1 to 6) and apply security headers

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Adds a "Security" section to the Wedding Website part of the spec: the Worker checks the Cloudflare Access token itself (WS-SC-1), security headers (WS-SC-2), guest input shown only as text and CSV formula guarding (WS-SC-3), same-site request checks with a signed HttpOnly SameSite cookie (WS-SC-4), a Cloudflare Turnstile check on the name lookup after repeated failures (WS-SC-5) and clean email header fields (WS-SC-6). WS-INV-6 gains the Turnstile exception.

The existing skeleton now sends the WS-SC-2 headers (CSP, HSTS, frame blocking, Permissions-Policy) and its one inline script moved to `js-flag.js` so the CSP needs no `unsafe-inline`. A test checks both. The other rows apply when the Worker is built.
