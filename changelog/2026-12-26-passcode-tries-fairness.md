# Keep the passcode page open to guests during a flood of wrong tries

- **Date:** Dec 26, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The site-wide limit on passcode tries now counts only wrong tries and leaves a small reserve for visitors with no wrong tries, and IPv6 visitors are counted by their network prefix.
