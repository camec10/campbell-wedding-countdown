# Campbell wedding

The code, the rules and the checks behind Cameron and Jenna's wedding on July 14, 2027. The main part is the **wedding website**; two small **Claude iPhone widgets** (a countdown and a task list) sit alongside it. `docs/capability-spec.md` is the contract for all of it.

## The wedding website

`thecampbellwedding2027.com` is the guests' home for the celebration in Tuscany, July 12–15, 2027.

**What a guest sees.** An invitation points them to the site. Until they type the shared passcode from the invitation they see only a passcode page; after that the whole site opens: Home with the love story and a photo carousel, Schedule, Guest Accommodation, Attire, RSVP, Things To Do, Vendors and FAQs. A Wedding Party page is built but switched off for now.

**How RSVP works.** A guest registers their party on the RSVP page, adding each guest's name, steak temperature and any dietary needs, plus a contact email, and can come back until the deadline to find the party again by any guest's name or the party's email and edit it. Each save sends the party a confirmation email and the couple a notice.

**What the couple do.** Cameron and Jenna sign in to an admin on the same site. From there they edit page text, schedule, accommodation and other details, upload photos, change the passcode and the email wording, watch the parties come in and download them to Excel. Nothing needs a deploy.

**How it is built.** One Cloudflare Worker serves everything (`site/worker/`): the passcode gate, the static pages built from `site/`, the RSVP, the photos and the admin. Guest data lives only in Cloudflare, never in this public repository. The site is not a widget; its rules are the "Wedding Website" section (WS-* IDs) of `docs/capability-spec.md`. The next section draws the system.

## Architecture

Pictures of the whole system, drawn from the code, the workflows and the spec on `main` (`node scripts/architecture.mjs` redraws the first two by hand). Gold padlocks mark the protections. The logos are the services' own marks, unchanged and used only to name what the project runs on; the other icons are simple pictograms.

### How the site runs

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/architecture/runtime-dark.svg">
  <img src="docs/architecture/runtime.svg" alt="Architecture of the running site. Guests, Google Search and the couple reach one Cloudflare Worker through the domain, Cloudflare's edge protection and Cloudflare Access. The Worker holds the passcode gate, static pages, RSVP, admin, photos and emails, and uses D1, R2 and Images. RSVP emails go out through Resend." width="100%">
</picture>

### How a change goes live

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/architecture/pipeline-dark.svg">
  <img src="docs/architecture/pipeline.svg" alt="How a change is built, checked and deployed. Claude builds on a branch and opens a draft pull request on GitHub. GitHub Actions run the spec checks, a separate Claude validator and code scanning. Main is protected and only Cameron merges. A deploy workflow then updates Cloudflare, and the Claude widgets are published by hand." width="100%">
</picture>

Nothing reaches the live site or a live widget except from `main`, after Cameron merges. The `Protect main` ruleset requires a pull request and the checks `test`, `site-guard`, `separation`, `npm-audit` and the two CodeQL analyses.

### The protections, in words

- **Guests:** one shared passcode in front of every page, with limits on tries; requests that change anything must come from the site itself; guest text is always shown as text; strict browser security headers; no tracking; search engines may list only the passcode page.
- **Admin:** Cloudflare Access sign-in, and the Worker checks the sign-in again itself.
- **Data:** guest data lives only in D1; photos sit in a private R2 bucket with their metadata stripped.
- **Repository:** nothing private in Git (a guard fails the pull request), a validator kept apart from the builder, Cameron approving any change to the rules, pinned workflow actions, code and dependency scanning, and secrets held only in GitHub and Cloudflare.

### Cloudflare setup outside the repository

Some of the setup lives only in the Cloudflare dashboard, so nothing in Git shows it. It is written here so it can be rebuilt or checked later. It holds no secret values.

- **Domain and DNS.** `thecampbellwedding2027.com` was bought through Cloudflare Registrar and its DNS is on Cloudflare. The domain is attached to the Worker as a Custom Domain, and the earlier `/*` route is kept. The old Pages project was deleted, so there is no Pages deploy any more.
- **Admin sign-in.** A Cloudflare Access application ("Wedding admin", free plan) covers the path `/api/admin` and allows only the couple's email addresses, with any sign-in method. The Worker checks Access's signed token again itself, so a request that skips Access is refused.
- **Worker secrets** (set in Cloudflare, never in Git): `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ADMIN_EMAILS` and `RESEND_API_KEY` are set by hand. `VISITOR_SALT` is generated once by the deploy workflow and never rotated. Without the Access ones the admin stays closed.
- **Deploy token.** The repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` let `deploy-worker.yml` deploy. The token needs Account > D1 > Edit, Account > Workers R2 Storage > Edit, Account > Workers Scripts > Edit and Zone > Workers Routes > Edit on this zone, and Zone > Zone > Read helps wrangler find the zone. Pull requests never see it, because the workflow runs from `main` only.
- **Bindings.** `wrangler.toml` binds the D1 database `campbell-wedding` (`DB`), the private R2 bucket `campbell-wedding-photos` (`PHOTOS`), Cloudflare Images (`IMAGES`) and the built pages (`ASSETS`). The deploy creates the database and the bucket if they are missing, and puts the database id into a CI copy of `wrangler.toml` only, so the committed file keeps a placeholder.
- **Cache setting.** The zone's Browser Cache TTL is set to "Respect Existing Headers", because the default forced a four-hour cache on the site's CSS and JS. The site now sends `no-cache` on those files.
- **HTTPS setting.** SSL/TLS > Edge Certificates > Always Use HTTPS is on, so a plain `http://` request to the domain or to `www` is redirected to `https://` before it reaches the Worker. Cloudflare's own HSTS setting stays off, because the Worker already sends the Strict-Transport-Security header itself (`site/worker/security.mjs`).
- **Minimum TLS version.** SSL/TLS > Edge Certificates > Minimum TLS Version is set to 1.2 (the default was 1.0), so Cloudflare refuses visitors whose browsers only speak older, weaker TLS. 1.3 was not chosen because it would shut out some older guest phones.
- **Free plans.** Everything runs on Cloudflare's and Resend's free plans, so the only cost is the domain (WS-INV-7). R2 may ask for a payment method on file even within its free allowance.
- **Not built yet.** The Cloudflare Turnstile bot check on the party lookup (WS-SC-5). It needs Turnstile site keys created in the dashboard when it is built.

### The database

The website keeps its data in one Cloudflare D1 database. The diagram shows every table from `site/worker/migrations/`: the RSVP tables in rose, the website support tables in plum. It holds structure only. Guest data lives in Cloudflare and never in this repository.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/erd/schema-dark.svg">
  <img src="docs/erd/schema.svg" alt="Database diagram. A party has many guests and many saved histories. The email log and the photos point at a party by id without a foreign key." width="100%">
</picture>

The diagram is drawn from the migrations by `scripts/database-diagram.mjs` (plain Node, no packages): run `node scripts/database-diagram.mjs` to redraw it by hand. After a merge to `main` that changes a migration, a GitHub Action redraws it and commits the new pictures. The script only decides how the tables look, so a table it has not seen before still appears, in a plum "new" box, until someone gives it a place.

## Repository layout

- `site/`: the wedding website. `site/build.mjs` builds the static pages, `site/worker/` is the Worker (gate, RSVP, photos, admin, emails, D1 migrations and `wrangler.toml`).
- `widgets/countdown/` and `widgets/tasks/`: the source of the two widgets (`widget.js`, `widget.json`), the same files that are published as their Claude artifacts.
- `assets/`: the couple's photo for the Wedding Countdown widget.
- `ROADMAP.md`: ideas that are not built yet, grouped as Now, Next and Later.
- `docs/capability-spec.md`: the approved widget list and every capability of each widget and of the wedding website, each with an ID and a pass condition. This file is the source of truth; the Claude Doc "Wedding countdown widget capability spec" is a retired copy.
- `changelog/`: one file per pull request, with the published widget version when there is one. `CHANGELOG.md` is generated from these files after each merge; don't edit it. Either kind of pull request may add an entry.
- `test/*.test.mjs`: automated checks for the spec, named by spec ID (`spec.test.mjs` for Wedding Countdown and INV-2, `tasks.test.mjs` for Wedding Tasks, the rest for the website and the pipeline scripts). `test/runtime.mjs` is a small stand-in for the widget runtime so the checks run with plain Node.
- `docs/erd/` and `docs/architecture/`: the database and architecture pictures. `scripts/database-diagram.mjs` draws the first from the migrations; `scripts/architecture.mjs` draws the second.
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

## Changing the website or a widget

Work on a branch and open a pull request to `main`, as a draft: it stays a draft while it is built in small commits, and the author marks it ready only when the change is complete, tests pass and the description matches. The validator runs only on ready pull requests, so each one is judged once, as a whole. A website change deploys by itself after it merges: `.github/workflows/deploy-worker.yml` runs the tests, builds `site/dist`, applies any new D1 migrations and deploys the Worker, only from `main`.

- **Spec checks** (`.github/workflows/spec.yml`) run the deterministic tests in GitHub Actions on every push and pull request. No key or secret is needed.
- **Spec validator** (`.github/workflows/spec-validator.yml`) runs the independent validator agent in `.claude/agents/spec-validator.md` on Cameron's Claude plan (repository secret `CLAUDE_CODE_OAUTH_TOKEN`, made with `claude setup-token`). It sees only the spec, the candidate files, the tests and the diff, never the builder's notes. It renders every size of each widget on every test date, checks the website against its WS-* rows, and checks each spec ID, the items the tests can't (INV-2, INV-7, contrast), wording and layout, tests that were weakened or deleted, and new behavior with no spec row. Before it runs, a script fixes its scope: one row for every invariant and every spec ID the diff touches (`node .github/scripts/validator-report.mjs scope`). Its report must be in a fixed shape with a row for each scoped ID (`validator-report.mjs check`). It posts the report, starting `VERDICT: PASS` or `VERDICT: FAIL`, as a PR comment, and the check fails on FAIL. A report in the wrong shape is posted as `VERDICT: REJECTED` and is not a verdict; a skipped run (a validator PR) says `VERDICT: SKIPPED`.
  - It runs only on `pull_request` to `main` (never `pull_request_target`), only for branches in this repository (forks are skipped and never get the secret), only for PRs opened by the repository owner, and not on drafts. It refuses a PR that commits its own `spec-validation.md`, and posts a verdict only when the validator itself finished. A new push cancels the older run.
  - If the Actions run can't happen, the same agent is run by hand in a fresh session and its report posted the same way, following `.claude/skills/run-spec-validator/SKILL.md`.

There are two kinds of pull request, and they are never mixed:

- **Feature PR:** widget or website code (`site/`, and the folders on the spec's approved widget list, today `widgets/countdown/` and `widgets/tasks/`, plus `assets/` and any `widget.js` or `widget.json`) together with the spec rows and tests the change deliberately alters. The validator checks it against the spec and also looks for loosened tests. It merges only when Spec checks are green and the latest validator comment on its current head says `VERDICT: PASS`, and Cameron merges it.
- **Validator PR:** only the judge: the validator agent (`.claude/agents/` and `.claude/skills/`), everything in `.github/` (workflows, CODEOWNERS, the separation script), `package.json` (which defines `npm test`) and the spec's approved widget list, since adding a widget needs Cameron's deliberate yes. Nothing else goes in it. Cameron reviews it personally; a validator verdict on it is only a second opinion. It merges when Spec checks are green and Cameron has approved it.

The `separation` job in Spec checks (`.github/scripts/separation.mjs`) fails any pull request that changes feature files (widgets, `site/`, `assets/`) together with validator-side files. The spec, the tests and the validator side are all listed in `.github/CODEOWNERS`, so Cameron is the reviewer for those changes.

The order for every change:

1. The builder changes the website or widget, updates any spec rows the change deliberately alters (and their tests), and gets `npm test` and the widget skill's checker clean.
2. A fresh spec validator reviews the pull request and posts its verdict. Failures go back to the builder; after a fix a new validator runs again on the new head.
3. Cameron reviews and merges the pull request.
4. For a website change, the deploy workflow publishes it by itself. For a widget, only then is its artifact republished, from the files on `main`, and the published version recorded in its `changelog/` entry.

Nothing reaches the live website or a live widget before the merge.

## Claude widgets

Two small iPhone widgets, secondary to the website. Only the widgets on the spec's approved list may exist; today they are:

- **Wedding Countdown** (`widgets/countdown/`): the Home and Lock Screen widget that counts down to Wednesday, July 14, 2027, then counts the days married.
- **Wedding Tasks** (`widgets/tasks/`): a matching widget for our shared Todoist wedding tasks. It is separate because a widget with a connector can't load the photo in Wedding Countdown.

To see what a size draws: `TZ=America/New_York node test/render.mjs medium 2027-07-14` (Wedding Tasks: `TZ=America/New_York node test/render-tasks.mjs large 2026-12-20`, with an optional third argument `none`, `waiting`, `failed` or `many` for its other states).

Cloudflare, GitHub, Claude, Google and Resend are trademarks of their owners. They are named here only to say which services the project uses; there is no affiliation or endorsement.
