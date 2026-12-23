# Site code: share one escape function (in security.mjs), one gold-line drawing and the response helpers

- **Date:** Dec 23, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

No change to what guests or admins see. `esc()` now lives in `security.mjs` (still re-exported from `layout.mjs`) and the email code uses it, the Schedule's two gold lines are built from one shared drawing, and the Worker's JSON and redirect responses come from one place in `security.mjs`.
