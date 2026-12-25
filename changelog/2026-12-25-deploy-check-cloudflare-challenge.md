# Tell a Cloudflare bot challenge from a real failure in the deploy check

- **Date:** Dec 25, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

The check after a deploy no longer fails the run when Cloudflare answers the GitHub runner with its bot challenge (HTTP 403 with `cf-mitigated: challenge`). The run stays green but shows a "Site NOT verified" warning and summary. Any other failure, including a real 403 from the site, still fails the run.
