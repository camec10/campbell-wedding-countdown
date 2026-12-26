# Check the Worker on its workers.dev address after a deploy

- **Date:** Dec 25, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

Cloudflare's bot challenge turned the GitHub runner away from the domain, so the deploy run was marked failed. The deploy now turns on the Worker's workers.dev address (same passcode gate) only for the check, verifies the Worker there, and turns the address off again in a last step that always runs (and fails the run visibly if it can't), so a green run means the Worker was verified. The domain is probed too; if only the bot challenge answers there, the run stays green and says the domain was not probed. Any other failure, including a real 403, still fails the run. If there is no workers.dev address, the run falls back to a "Site NOT verified" warning.
