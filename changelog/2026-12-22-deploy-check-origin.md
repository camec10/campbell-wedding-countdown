# Send the site's Origin in the deploy check

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** Validator PR (Cameron reviews)

The check at the end of the Worker deploy posts to `/api/lookup` without an `Origin` header, which the Worker refuses with 403 since requests must come from the site (WS-SC-4), so the deploy job reported a failure even though the Worker was live. The check now sends `Origin: https://thecampbellwedding2027.com`, like a browser would.
