# Skip the regular AI validator on validator pull requests

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

The regular spec validator no longer runs on a PR that changes only validator-side files (`.claude/agents/`, `.github/`, `package.json`, `CLAUDE.md`), the approved widget list and/or the change log. The gate posts `VERDICT: SKIPPED`. The five-case self-test still runs when the agent file changes. Feature PRs are unchanged.
