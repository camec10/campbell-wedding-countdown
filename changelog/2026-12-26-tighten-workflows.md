# Pin the deploy tool and tighten workflow permissions

- **Date:** Dec 26, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

The deploy workflow now runs one exact Wrangler version; the validator and Spec checks workflows get only the token permissions each job needs; the self-test no longer builds a shell command from a template value.
