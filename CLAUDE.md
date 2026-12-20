# Rules for agents working on this repo

- The live widget is the Claude artifact "Wedding Countdown" (slug 9224ff45-a0cd-4548-ac1f-f716665d6ef6). Update that artifact; never make a second widget. Keep `widget/` in this repo in sync with what is published.
- `docs/capability-spec.md` is the contract. Every widget change must be validated against it by a SEPARATE, fresh validator agent that sees only the spec and the candidate files, not the builder's reasoning. Nothing is published until it passes.
- Run `npm test` before and after any change. If a change deliberately alters a capability, update the spec row and its test in the same change.
- The spec's source of truth is the Claude Doc; re-export it here when it changes.
