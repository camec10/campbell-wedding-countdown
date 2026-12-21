# Move the widgets into widgets/countdown/ and widgets/tasks/

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

Second of three steps. `widget/` became `widgets/countdown/` and `tasks-widget/` became `widgets/tasks/`, with no change to any widget file. The tests, README and CLAUDE.md now use the new paths. Published artifacts keep their slugs and need no republish. Still to do, as a validator PR: remove the old `widget/` and `tasks-widget/` rows from the approved list and update the validator self-test patches (`.github/validator-selftest/cases/`) to the new paths.
