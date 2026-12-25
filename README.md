# Campbell wedding

Everything for Cameron and Jenna's wedding on July 14, 2027: two Claude iOS widgets and the wedding website that replaces their Zola site. `docs/capability-spec.md` is the contract for all of it.

## Widgets

Only the widgets on the spec's approved list may exist; today they are:

- **Wedding Countdown** (`widgets/countdown/`): the iPhone Home and Lock Screen widget that counts down to Wednesday, July 14, 2027, then counts the days married.
- **Wedding Tasks** (`widgets/tasks/`): a matching widget for our shared Todoist wedding tasks. It is separate because a widget with a connector can't load the photo in Wedding Countdown.

## Wedding website

The couple's guest site at `thecampbellwedding2027.com`, behind one shared guest passcode: home (with the love story), schedule, guest accommodation, attire, RSVP, things to do and FAQs. A Wedding Party page is built but switched off for now (WS-PG-12), and a Vendors page appears in the menu once a vendor is saved in the admin (WS-PG-15). It is not a widget and is not on the approved widget list; its rules are the "Wedding Website" section (WS-* IDs) of the spec. Its code lives under `site/`.

One Cloudflare Worker serves everything (`site/worker/`): the passcode gate, the static pages built from `site/`, the RSVP, the photos and the admin. The only public page is the passcode page at `/` (search engines may list it; every other page and file asks for the passcode first). Guests register their own party on the RSVP page and can find it again by typing any guest's name or the party's email, and the couple manage the page text, photos, emails, the passcode and the RSVP list from an admin that needs a sign-in. Each saved RSVP sends the party a confirmation email and the couple a notice, and the admin can download the parties as an Excel file. Guest data, contact lines and all secrets live in Cloudflare and never go in this public repository.

## Architecture

Three small diagrams, because one big one would be unreadable on a phone. Each is checked against the spec and the workflows on `main`.

### How a request is served

Every request goes through the Worker first, even one for a plain page. Without the passcode a visitor gets only the passcode page, its styles and fonts, and the crest picture and icon: no guest page and no guest data.

```mermaid
flowchart TD
  G["Guest's browser"] --> W["Cloudflare Worker<br/>(first stop for<br/>every request)"]
  A["Cameron or Jenna"] --> X["Cloudflare Access<br/>sign-in"]
  X --> W
  W --> P{"Guest passcode<br/>entered?"}
  P -- no --> U["Passcode page only"]
  P -- yes --> C["Static pages,<br/>RSVP, photos"]
  W -. "admin token<br/>checked again" .-> M["Admin screens"]
  C --> D[("D1 database")]
  M --> D
  C --> B[("R2 bucket<br/>private photos")]
  M --> B
  C --> E["Resend<br/>emails"]
  C --> I["Cloudflare Images<br/>small crest icon"]
```

### How a change gets live

Nothing reaches the live site or a live widget except from `main`, after Cameron merges. The `Protect main` ruleset requires a pull request and the checks `test`, `site-guard`, `separation`, `npm-audit` and the two CodeQL analyses.

```mermaid
flowchart TD
  B["Branch"] --> PR["Draft pull request<br/>(built in small steps)"]
  PR --> RD["Author signs off<br/>and marks it ready"]
  RD --> C["Spec checks<br/>tests, separation,<br/>private-data guard"]
  RD --> V["Spec validator<br/>(fresh agent, sees only<br/>the spec and the files)"]
  RD --> Q["CodeQL and<br/>dependency audit"]
  C --> M{"Checks green and<br/>Cameron approves?"}
  V --> M
  Q --> M
  M -- yes --> MAIN["Merge to main"]
  MAIN --> DW["Website files changed:<br/>deploy workflow runs tests,<br/>builds, migrates D1,<br/>deploys the Worker"]
  MAIN --> PW["Widget files changed:<br/>republish the widget<br/>from main's files"]
  MAIN --> CL["Change log and<br/>database diagram<br/>redrawn by bots"]
```

### Where the protections sit

```mermaid
flowchart TD
  subgraph Site["Running site"]
    S1["Passcode gate,<br/>rate-limited tries"] --> S2["Changes must come<br/>from the site itself"]
    S2 --> S3["Guest text shown as text,<br/>strict security headers"]
    S3 --> S4["Private data and photos,<br/>no tracking, no indexing"]
    A1["Admin: Cloudflare Access<br/>sign-in"] --> A2["Worker checks the<br/>sign-in again"]
  end
  subgraph Repo["Repository and pipeline"]
    R1["Nothing private in Git<br/>(a guard fails the PR)"] --> R2["Validator kept apart<br/>from the builder"]
    R2 --> R3["Cameron approves changes<br/>to the rules and validator"]
    R3 --> R4["Pinned actions, scanning,<br/>secrets only in Cloudflare<br/>and GitHub"]
  end
```

### The database

The website keeps its data in one Cloudflare D1 database. The diagram shows every table from `site/worker/migrations/`: the RSVP tables in rose, the website support tables in plum, and the four older tables that are kept but unused in the dashed box. It holds structure only. Guest data lives in Cloudflare and never in this repository.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/erd/schema-dark.svg">
  <img src="docs/erd/schema.svg" alt="Database diagram. A party has many guests and many saved histories. The email log and the photos point at a party by id without a foreign key. Four older RSVP tables are kept but unused." width="100%">
</picture>

The diagram is drawn from the migrations by `docs/erd/build.mjs` (plain Node, no packages): run `node docs/erd/build.mjs` to redraw it by hand. After a merge to `main` that changes a migration, a GitHub Action redraws it and commits the new pictures. The script only decides how the tables look, so a table it has not seen before still appears, in a plum "new" box, until someone gives it a place.

## Repository layout

- `widgets/countdown/` and `widgets/tasks/`: the source of the two widgets (`widget.js`, `widget.json`), the same files that are published as their Claude artifacts.
- `site/`: the wedding website. `site/build.mjs` builds the static pages, `site/worker/` is the Worker (gate, RSVP, photos, admin, emails, D1 migrations and `wrangler.toml`).
- `assets/`: the couple's photo for the Wedding Countdown widget.
- `docs/capability-spec.md`: the approved widget list and every capability of each widget and of the wedding website, each with an ID and a pass condition. This file is the source of truth; the Claude Doc "Wedding countdown widget capability spec" is a retired copy.
- `changelog/`: one file per pull request, with the published widget version when there is one. `CHANGELOG.md` is generated from these files after each merge; don't edit it. Either kind of pull request may add an entry.
- `test/*.test.mjs`: automated checks for the spec, named by spec ID (`spec.test.mjs` for Wedding Countdown and INV-2, `tasks.test.mjs` for Wedding Tasks, the rest for the website and the pipeline scripts). `test/runtime.mjs` is a small stand-in for the widget runtime so the checks run with plain Node.
- `docs/erd/`: the database diagram and the script that draws it from the migrations.
- `.github/`: the workflows, CODEOWNERS, the scripts they run and the validator self-test cases. `.claude/agents/` holds the validator agent and `.claude/skills/` the step-by-step skills for running it and for writing pull request descriptions.
- `CLAUDE.md`: the rules every AI agent working on this repository follows.

## Running the checks

```sh
npm test   # Node 20 or later, no dependencies
```

They also run on every push and pull request (`.github/workflows/spec.yml`), together with the `separation` job and the private-data guard `.github/scripts/site-guard.mjs` (WS-INV-3).

Other automatic checks: CodeQL and a weekly dependency audit (`codeql.yml`, `audit.yml`), Dependabot updates, and `pr-format.yml`, which checks a pull request's title and description layout (it is not a required check; the format and wording live in `.claude/skills/write-pr-description/SKILL.md`).

Covered automatically: the website's WS-* rows (`test/site.test.mjs` and the other website tests); INV-1, 2 (widget files only in folders on the approved list, under their listed names), 3, 4, 5, 6; SM, MD, LG, XL, IP, LS, MS; TM-1 to TM-8; LK-1 to 4; AX-1, 2.
Wedding Tasks (`test/tasks.test.mjs`): every TK ID except TK-INV-5 (the widget skill’s own `check.mjs`).
Not covered here: INV-2's artifact side (no third artifact, checked when publishing), INV-7 (the widget skill's own `check.mjs`), and LK-3 only as a WCAG approximation of the checker's contrast rules.

## Changing a widget or the website

Work on a branch and open a pull request to `main`, as a draft: it stays a draft while it is built in small commits, and the author marks it ready only when the change is complete, tests pass and the description matches. The validator runs only on ready pull requests, so each one is judged once, as a whole. A website change deploys by itself after it merges: `.github/workflows/deploy-worker.yml` runs the tests, builds `site/dist`, applies any new D1 migrations and deploys the Worker, only from `main`.

- **Spec checks** (`.github/workflows/spec.yml`) run the deterministic tests in GitHub Actions on every push and pull request. No key or secret is needed.
- **Spec validator** (`.github/workflows/spec-validator.yml`) runs the independent validator agent in `.claude/agents/spec-validator.md` on Cameron's Claude plan (repository secret `CLAUDE_CODE_OAUTH_TOKEN`, made with `claude setup-token`). It sees only the spec, the candidate files, the tests and the diff, never the builder's notes. It renders every size of each widget on every test date, checks the website against its WS-* rows, and checks each spec ID, the items the tests can't (INV-2, INV-7, contrast), wording and layout, tests that were weakened or deleted, and new behavior with no spec row. Before it runs, a script fixes its scope: one row for every invariant and every spec ID the diff touches (`node .github/scripts/validator-report.mjs scope`). Its report must be in a fixed shape with a row for each scoped ID (`validator-report.mjs check`). It posts the report, starting `VERDICT: PASS` or `VERDICT: FAIL`, as a PR comment, and the check fails on FAIL. A report in the wrong shape is posted as `VERDICT: REJECTED` and is not a verdict; a skipped run (a validator PR) says `VERDICT: SKIPPED`.
  - It runs only on `pull_request` to `main` (never `pull_request_target`), only for branches in this repository (forks are skipped and never get the secret), only for PRs opened by the repository owner, and not on drafts. It refuses a PR that commits its own `spec-validation.md`, and posts a verdict only when the validator itself finished. A new push cancels the older run.
  - If the Actions run can't happen, the same agent is run by hand in a fresh session and its report posted the same way, following `.claude/skills/run-spec-validator/SKILL.md`.

There are two kinds of pull request, and they are never mixed:

- **Feature PR:** widget or website code (`site/`, and the folders on the spec's approved widget list, today `widgets/countdown/` and `widgets/tasks/`, plus `assets/` and any `widget.js` or `widget.json`) together with the spec rows and tests the change deliberately alters. The validator checks it against the spec and also looks for loosened tests. It merges only when Spec checks are green and the latest validator comment on its current head says `VERDICT: PASS`, and Cameron merges it.
- **Validator PR:** only the judge: the validator agent (`.claude/agents/` and `.claude/skills/`), everything in `.github/` (workflows, CODEOWNERS, the separation script), `package.json` (which defines `npm test`) and the spec's approved widget list, since adding a widget needs Cameron's deliberate yes. Nothing else goes in it. Cameron reviews it personally; a validator verdict on it is only a second opinion. It merges when Spec checks are green and Cameron has approved it.

The `separation` job in Spec checks (`.github/scripts/separation.mjs`) fails any pull request that changes feature files (widgets, `site/`, `assets/`) together with validator-side files. The spec, the tests and the validator side are all listed in `.github/CODEOWNERS`, so Cameron is the reviewer for those changes.

To see what a size draws: `TZ=America/New_York node test/render.mjs medium 2027-07-14` (Wedding Tasks: `TZ=America/New_York node test/render-tasks.mjs large 2026-12-20`, with an optional third argument `none`, `waiting`, `failed` or `many` for its other states).

The order for every change:

1. The builder changes the widget or website, updates any spec rows the change deliberately alters (and their tests), and gets `npm test` and the widget skill's checker clean.
2. A fresh spec validator reviews the pull request and posts its verdict. Failures go back to the builder; after a fix a new validator runs again on the new head.
3. Cameron reviews and merges the pull request.
4. Only then is that widget's own artifact republished, from the files on `main`, and the published version recorded in its `changelog/` entry.

Nothing reaches the live widget or the live website before the merge. After a merge, a website change goes live by itself (see above); a widget is republished by hand.
