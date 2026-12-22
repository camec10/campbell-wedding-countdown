# Build the admin sign-in and Guests screen

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Wedding Website step: the admin area at `/api/admin` (WS-AD-1, WS-AD-2, WS-AD-5, WS-SC-1). Cloudflare Access is the sign-in, and the Worker also checks the Access token on every admin request, so the Worker's own address cannot be used to skip it. The Guests screen adds, edits and deletes parties (one name per line, children included, alternate spellings after a bar), imports pasted or CSV rows with a preview and clear row errors, and exports CSV with a formula guard. A name that another party already answers to is refused so the name lookup stays unambiguous. The response overview and settings come in the next step.

One existing test changed on purpose: it expected `/api/admin` to answer 404 before any admin existed; it now expects 503 (admin closed until Access is set up).
