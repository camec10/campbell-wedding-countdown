# Make every validator report cover the same IDs in the same shape

- **Date:** Dec 23, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

A script now lists the spec IDs a report must cover (every INV row, every ID the diff mentions, and the site, Countdown or Tasks rows when those folders change). The validator gives one row per ID using four result words: PASS, FAIL, NOT RUN, NOT PRESENT. A second script rejects a report that misses an ID, groups IDs, uses another word, has a FAIL without a file reference, has a verdict that doesn't match its rows, or has no table; the workflow then posts `VERDICT: REJECTED` instead of a verdict. A third check reports spec rows that mention an ID that isn't in the spec. Builder-session backup reports must pass the same check.

A repo skill, `.claude/skills/run-spec-validator/SKILL.md`, gives the order of steps for running the validator and posting its report (including the backup path when a session runs it itself); the agent file points to it, and the scripts remain the enforcement. `.claude/skills/` now counts as validator-side for the separation check and the validator skip, and is covered by CODEOWNERS.
