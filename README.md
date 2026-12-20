# Campbell wedding countdown

Wedding Countdown Claude iOS widget for our wedding: the iPhone Home and Lock Screen widget that counts down to Wednesday, July 14, 2027, then counts the days married.

- `widget/widget.js`, `widget/widget.json`: the widget source, copied from the live Claude widget artifact ("Wedding Countdown").
- `docs/capability-spec.md`: every capability the widget has, each with an ID and a pass condition. Exported from the Claude Doc "Wedding countdown widget capability spec".
- `test/spec.test.mjs`: automated checks for the spec, named by spec ID. `test/runtime.mjs` is a small stand-in for the widget runtime so the checks run with plain Node.

## Running the checks

```sh
npm test   # Node 20 or later, no dependencies
```

They also run on every push and pull request (`.github/workflows/spec.yml`).

Covered automatically: INV-1, 3, 4, 5, 6; SM, MD, LG, XL, IP, LS, MS; TM-1 to TM-8; LK-1 to 4; AX-1, 2.
Not covered here: INV-2 (one artifact, checked when publishing), INV-7 (the widget skill's own `check.mjs`), and LK-3 only as a WCAG approximation of the checker's contrast rules.

## Changing the widget

Every change follows the spec's validation process:

1. The builder changes the widget, updates any spec rows the change deliberately alters, and gets `npm test` and the widget skill's checker clean.
2. A separate validator agent, which never saw the builder's work, gets only the spec and the candidate `widget.js` / `widget.json` and checks every ID.
3. Failures go back to the builder; after a fix a fresh validator runs the full spec again.
4. Only then is the same artifact republished, the files here updated, and a line added to the spec's change log.
