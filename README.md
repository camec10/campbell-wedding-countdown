# Campbell wedding

Everything for Cameron and Jenna's wedding on July 14, 2027: two Claude iOS widgets and, being planned, a wedding website to replace their Zola site. `docs/capability-spec.md` is the contract for both.

## Widgets

Only the widgets on the spec's approved list may exist; today they are:

- **Wedding Countdown** (`widgets/countdown/`): the iPhone Home and Lock Screen widget that counts down to Wednesday, July 14, 2027, then counts the days married.
- **Wedding Tasks** (`widgets/tasks/`): a matching widget for our shared Todoist wedding tasks. It is separate because a widget with a connector can't load the photo in Wedding Countdown.

## Wedding website (planned)

A public guest site with no passcode (home, schedule, accommodation, wedding party, attire, RSVP, things to do, FAQs) on Cloudflare Pages, with the RSVP on a Worker and D1. It is not a widget and is not on the approved widget list; its rules are the "Wedding Website" section (WS-* IDs) of the spec. Its code will live under `site/`. Guests find their party by typing their name as printed on the invitation. Guest data, contact lines and all secrets stay in Cloudflare and never go in this public repository.

## Repository layout

- `widgets/countdown/widget.js`, `widgets/countdown/widget.json`: the Wedding Countdown source, copied from its live Claude widget artifact.
- `widgets/tasks/`: the Wedding Tasks source, added with its first pull request together with its spec section, tests and `test/render-tasks.mjs`.
- `docs/capability-spec.md`: the approved widget list and every capability of each widget and of the wedding website, each with an ID and a pass condition. This file is the source of truth; the Claude Doc "Wedding countdown widget capability spec" is a retired copy.
- `changelog/`: one file per pull request for every change to the widgets, the spec or the validator, with the published widget version. `CHANGELOG.md` holds the older rows. Either kind of pull request may add an entry.
- `test/*.test.mjs`: automated checks for the spec, named by spec ID (`spec.test.mjs` for Wedding Countdown and INV-2). `test/runtime.mjs` is a small stand-in for the widget runtime so the checks run with plain Node.

## Running the checks

```sh
npm test   # Node 20 or later, no dependencies
```

They also run on every push and pull request (`.github/workflows/spec.yml`).

Covered automatically: INV-1, 2 (widget files only in folders on the approved list, under their listed names), 3, 4, 5, 6; SM, MD, LG, XL, IP, LS, MS; TM-1 to TM-8; LK-1 to 4; AX-1, 2.
Wedding Tasks (`test/tasks.test.mjs`): every TK ID except TK-INV-5 (the widget skill’s own `check.mjs`).
Not covered here: INV-2's artifact side (no third artifact, checked when publishing), INV-7 (the widget skill's own `check.mjs`), and LK-3 only as a WCAG approximation of the checker's contrast rules.

## Changing a widget or the website

Work on a branch and open a pull request to `main`.

- **Spec checks** (`.github/workflows/spec.yml`) run the deterministic tests in GitHub Actions on every push and pull request. No key or secret is needed.
- **Spec validator** (`.github/workflows/spec-validator.yml`) runs the independent validator agent in `.claude/agents/spec-validator.md` on Cameron's Claude plan (repository secret `CLAUDE_CODE_OAUTH_TOKEN`, made with `claude setup-token`). It sees only the spec, the candidate files, the tests and the diff, never the builder's notes. It renders every size of each widget on every test date and checks each spec ID, the items the tests can't (INV-2, INV-7, contrast), wording and layout, tests that were weakened or deleted, and new behavior with no spec row. It posts its report, starting `VERDICT: PASS` or `VERDICT: FAIL`, as a PR comment, and the check fails on FAIL.
  - It runs only on `pull_request` to `main` (never `pull_request_target`), only for branches in this repository (forks are skipped and never get the secret), only for PRs opened by the repository owner, and not on drafts. It refuses a PR that commits its own `spec-validation.md`, and posts a verdict only when the validator itself finished. A new push cancels the older run.
  - The same agent can also run from the Claude project that maintains this widget, as a backup, and posts its report the same way.

There are two kinds of pull request, and they are never mixed:

- **Feature PR:** widget code (the folders on the spec's approved widget list, today `widgets/countdown/` and `widgets/tasks/`, plus `assets/` and any `widget.js` or `widget.json`) together with the spec rows and tests the change deliberately alters. The validator checks it against the spec and also looks for loosened tests. It merges only when Spec checks are green and the latest validator comment on its current head says `VERDICT: PASS`, and Cameron merges it.
- **Validator PR:** only the judge: the validator agent (`.claude/agents/`), everything in `.github/` (workflows, CODEOWNERS, the separation script), `package.json` (which defines `npm test`) and the spec's approved widget list, since adding a widget needs Cameron's deliberate yes. Nothing else goes in it. Cameron reviews it personally; a validator verdict on it is only a second opinion. It merges when Spec checks are green and Cameron has approved it.

The `separation` job in Spec checks (`.github/scripts/separation.mjs`) fails any pull request that changes widget files together with validator-side files. The spec, the tests and the validator side are all listed in `.github/CODEOWNERS`, so with branch protection on, those changes need Cameron's own approval.

To see what a size draws: `TZ=America/New_York node test/render.mjs medium 2027-07-14` (Wedding Tasks: `TZ=America/New_York node test/render-tasks.mjs large 2026-12-20`, with an optional third argument `none`, `waiting`, `failed` or `many` for its other states).

The order for every change:

1. The builder changes the widget, updates any spec rows the change deliberately alters (and their tests), and gets `npm test` and the widget skill's checker clean.
2. A fresh spec validator reviews the pull request and posts its verdict. Failures go back to the builder; after a fix a new validator runs again on the new head.
3. Cameron reviews and merges the pull request.
4. Only then is that widget's own artifact republished, from the files on `main`, and the published version recorded in its `changelog/` entry.

Nothing reaches the live widget before the merge.

## Database

The website keeps its data in one Cloudflare D1 database. The diagram shows every table from `site/worker/migrations/`: the RSVP tables in rose, the website support tables in plum, and the four older tables that are kept but unused in the dashed box. It holds structure only. Guest data lives in Cloudflare and never in this repository.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/erd/schema-dark.svg">
  <img src="docs/erd/schema.svg" alt="Database diagram. A party has many guests and many saved histories. The email log and the photos point at a party by id without a foreign key. Four older RSVP tables are kept but unused." width="100%">
</picture>

The diagram is drawn from the migrations by `scripts/database-diagram.mjs` (plain Node, no packages): run `node scripts/database-diagram.mjs` to redraw it by hand. After a merge to `main` that changes a migration, a GitHub Action redraws it and commits the new pictures. The script only decides how the tables look, so a table it has not seen before still appears, in a plum "new" box, until someone gives it a place.
