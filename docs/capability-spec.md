# Campbell wedding capability spec

Dec 20, 2026 · @Cameron Campbell

This file is the source of truth for what this repository builds: the couple’s widgets and their wedding website. Every change to it is made by pull request to this repository. The Claude Doc of the same name is a retired copy. Changes are recorded in `changelog/` (older ones in `CHANGELOG.md`), not here.

## Purpose

This spec lists every capability of the couple’s widgets and of their wedding website, each with an ID and a pass condition. Any change to a widget or to the website must keep every capability passing unless the change deliberately alters it, in which case this spec is updated in the same change. The widgets come first (sections down to “Wedding Tasks widget”); the website has its own section, “Wedding Website” (WS-* IDs).

Only the widgets on this approved list may exist. The wedding website is not a widget and is not on this list; it has its own section and its own rules. Adding a widget means adding a row here first, in a change that touches no widget code, and Cameron approves it by merging that change.

| Widget | Files in the repository | Artifact | Spec section |
| --- | --- | --- | --- |
| Wedding Countdown | widgets/countdown/ | [Wedding Countdown](https://claude.ai/artifact/K3hb9iq4p6nx5YwbpRAUe1) (slug 9224ff45-a0cd-4548-ac1f-f716665d6ef6) | Every section below unless marked otherwise |
| Wedding Tasks | widgets/tasks/ | [Wedding Tasks](https://claude.ai/artifact/PwdEw3NmZcMwWBpQdEL2AQ) (slug b9c98c44-5b2b-4504-bc5c-5aab035635cd) | Section “Wedding Tasks widget” (TK-* IDs) |

Wedding Tasks exists because a widget with a connector can’t load the couple’s photo, so the Todoist task list can’t live in Wedding Countdown (Cameron’s decision, Dec 21, 2026). The rows below describe Wedding Countdown, except INV-2, which covers every widget on the list.

Two separate agents work from it. A builder agent makes the change. A validator agent that never saw the builder’s work reads only this spec and the candidate files (widgets or website), then reports pass or fail for each ID. The spec describes behavior a person sees, not code, so it stays valid if the code is rewritten.

## Fixed facts and invariants

| ID | Invariant | Pass condition |
| --- | --- | --- |
| INV-1 | Wedding date | The date is Wednesday, July 14, 2027, everywhere it appears |
| INV-2 | Approved widgets only | Only widgets on the approved list above exist (the wedding website under `site/` is not a widget; the Wedding Website section covers it), each in its own folder under its listed name. A change to a widget publishes a new version of that widget’s own artifact; no widget is replaced by a new artifact, and no artifact is made for a widget that isn’t on the list. A row is added to the list only in a change that touches no widget code. The change that first adds a listed widget’s folder also adds its spec section and tests. Exception: the validator’s self-test cases in `.github/validator-selftest/cases/*.patch` plant a deliberate bug, including an unlisted widget, as patch text. The self-test applies them only to a scratch copy, never to the repository, so they are not widgets and are not an INV-2 failure; a widget file anywhere else still is |
| INV-3 | Name | The widget is named “Wedding Countdown” |
| INV-4 | Works offline | One network host only, raw.githubusercontent.com, for the couple’s photo; no location, no connector, no settings. The count needs nothing but the clock, and shows even if the photo can’t load |
| INV-5 | No saved state | The widget keeps no state between runs; every picture is computed from the date alone |
| INV-6 | Day counting | Days are counted between calendar days in the phone’s own time zone, not by 24-hour periods |
| INV-7 | Passes the builder check | The widget skill’s `check.mjs` run ends with no `broken(` or `cut(` lines in any family |

The couple’s photo lives in the repository at assets/florence.jpg (black and white, metadata removed, 600x700) and loads from the main branch.

## Capabilities by size

Each size shows the count; larger sizes add layers. Sample values below are for December 20, 2026 (206 days to go).

| ID | Size | Capability | Pass condition |
| --- | --- | --- | --- |
| SM-1 | Small | Label | “Wedding” at top left (“Married” after the day) |
| SM-2 | Small | Arch badge | A small rose arch at top right with a filled heart, white in light mode and plum-black in dark mode |
| SM-3 | Small | Count | The day count, bold, the largest text, with “days to go” under it |
| SM-4 | Small | Date line | “Jul 14, 2027” at the bottom |
| MD-1 | Medium | Arch with count | A rose arch on the left holds the count and its unit, white in light mode and plum-black in dark mode |
| MD-2 | Medium | Date column | Right column reads “Our wedding” (“Married on” after), “July 14, 2027”, “Wednesday” |
| MD-3 | Medium | Weeks breakdown | Shows weeks and days left, e.g. “29 weeks, 3 days”; hidden when under 7 days or after the day |
| LG-1 | Large | Hero | Larger arch with the count, beside label, weekday, full date and weeks breakdown |
| LG-2 | Large | Five milestones | Six months out (Jan 14), 100-day mark (Apr 5), One month out (Jun 14), One week out (Jul 7), Wedding day (Jul 14), in that order |
| XL-1 | Extra large (iPhone) | Large plus calendar | Everything in Large, plus a July 2027 month calendar |
| XL-2 | Extra large (iPhone) | Wedding day circled | The 14th sits in a filled rose circle; other days are plain |
| IP-1 | iPad extra large | Two columns | Left: hero and July 2027 calendar. Right: all 7 milestones |
| IP-2 | iPad extra large | Seven milestones | The 5 above plus 200-day mark (Dec 26) and 50-day mark (May 25), in date order |
| PH-1 | Medium, Large, XL, iPad | Photo in the arch | The couple’s Florence photo fills the arch’s rounded top and fades into rose; the count and its unit sit on solid rose below it, never on the photo, at 34pt (28pt for 4 or more characters). VoiceOver reads the photo as “Our photo in Florence”. Small and the Lock Screen show no photo |
| LS-1 | Lock Screen round | Heart and count | Filled heart over the bare number (“Today” on the wedding day) |
| LS-2 | Lock Screen rectangle | Three lines | “Wedding”, “206 days to go”, “Jul 14, 2027” |
| LS-3 | Lock Screen inline | One line | “206 days to the wedding” |
| MS-1 | Large, XL, iPad | Next milestone | The first milestone on or after today has a filled rose heart and semibold name |
| MS-2 | Large, XL, iPad | Passed milestones | Show a check mark and muted text |
| MS-3 | Large, XL, iPad | Future milestones | Show an outline heart in gray |

## Time, look and accessibility

The validator renders the widget on each test date below, in every size, and checks the expected text.

| ID | Test date | Expected |
| --- | --- | --- |
| TM-1 | Dec 20, 2026 | “206” and “days to go”; weeks line “29 weeks, 3 days”; next milestone 200-day mark (iPad) or Six months out (Large and Extra large) |
| TM-2 | Jul 7, 2027 | “7” days to go; weeks line “1 week”; One week out is the next milestone |
| TM-3 | Jul 8, 2027 | “6” days to go; no weeks line |
| TM-4 | Jul 13, 2027 | “1” and “day to go” (singular) |
| TM-5 | Jul 14, 2027 | “Today” and “is the day”; inline reads “Wedding day!”; Wedding day is the next milestone |
| TM-6 | Jul 15, 2027 | “1” and “day married”; labels switch to “Married” / “Married on”; all milestones show checks |
| TM-7 | Jul 14, 2028 | “366” and “days married”; the count stays inside the arch. In the arch and the round Lock Screen, a count of 4 or more characters (“Today”, “1000”) switches to a smaller size |
| TM-8 | Any day | The picture moves to the next day at local midnight with the app closed (timeline entries 1 second after each of the next 3 local midnights; reload every 12 hours). Test with the process time zone set to the ctx time zone |

| ID | Area | Pass condition |
| --- | --- | --- |
| LK-1 | Light mode | Ivory ground #FBF6F1, warm dark ink #2A2426, dusty-rose arch #B4566A |
| LK-2 | Dark mode | Plum-black ground #1E1A1B, light ink #F4EEEA, pink arch #E59AAA |
| LK-3 | Contrast | Text on the arch and on the ground passes the checker’s contrast rules in both modes, and every text color, including gray and faded text, reaches 4.5:1 on its background |
| LK-4 | Tinted Home Screen | The count is the largest text in every Home Screen size and is marked accentable, so it stays the most prominent element when iOS draws everything in one color |
| AX-1 | VoiceOver | Milestone icons read “Passed”, “Next” or “Ahead”; the heart badge reads “Wedding” |
| AX-2 | No controls | The widget has no buttons or taps, so there is no dead state to check |

## Wedding Tasks widget

A second widget in the same invitation-card style shows the couple's shared Todoist project of wedding tasks, and ticks a task off with one tap (two if the iPhone asks to confirm). It cannot show the Florence photo: a widget that uses a connector may not load pictures from the web. Sample values below are for December 20, 2026, with the made-up tasks in `test/tasks-sample.mjs`.

### Fixed facts

| ID | Invariant | Pass condition |
| --- | --- | --- |
| TK-INV-1 | Name | The widget is named “Wedding Tasks” |
| TK-INV-2 | Data | The Todoist connector only, with the tools find-tasks and complete-tasks. It reads the open tasks of project 6jCxwq7ppq9hGW5V, everyone’s, up to 40. Completed or deleted tasks and tasks with no id are left out of the list and its counts; a task with a blank name reads “Untitled”. Links go only to app.todoist.com. No pictures, no other network access, no location, no settings |
| TK-INV-3 | Look | The countdown’s palette (LK-1, LK-2), with the rose arch and a filled heart as its badge, white in light mode and plum-black in dark mode |
| TK-INV-4 | Freshness | Reloads every 30 minutes; the picture moves to the next day 1 second after each of the next 3 local midnights |
| TK-INV-5 | Passes the builder check | The widget skill’s `check.mjs` run ends with no `broken(` or `cut(` lines in any family |

### Capabilities by size

| ID | Size | Capability | Pass condition |
| --- | --- | --- | --- |
| TK-SM-1 | Small | One task a page | Header “7 left” with page arrows; each page shows one task’s name (up to 3 lines) and its due line. No Done button (it needs medium or larger) |
| TK-MD-1 | Medium | Two tasks a page | Header “7 tasks left” with page arrows and Refresh; each row has the name (1 line), the due line and a “Done” button |
| TK-LG-1 | Large | Hero and list | A rose arch badge, “7 tasks left” (28pt bold) and Refresh at the top; the list header reads “Wedding · 206 days to go”; rows have the name (up to 2 lines), the due line and a “Done” check |
| TK-XL-1 | Extra large (iPhone) | Large plus counts | Everything in Large, plus three boxes filled with a soft rose-ivory (#F3E8E1 light, #2C2526 dark): Late (past due), Soon (due today through 30 days out) and Later (the rest, including no date). The Late number is deep rose-red (#A3283C light, #FF9C9C dark) when it isn’t 0. With more than 40 open tasks only the first 40 are read, so every count gets a “+” (“0+” included), meaning “at least” |
| TK-IP-1 | iPad extra large | Two columns | Left: the hero and the three counts. Right: the list, with Refresh on its header line |
| TK-LS-1 | Lock Screen round | Icon and count | A checklist icon over the number of tasks left |
| TK-LS-2 | Lock Screen rectangle | Three lines | “Wedding tasks”, “7 tasks left”, “206 days to go” |
| TK-LS-3 | Lock Screen inline | One line | “7 wedding tasks left” |
| TK-LS-4 | Lock Screen | States | Before the first load: the circle shows “–”, the rectangle’s second line reads “Waiting for Todoist” (“Tasks not loaded” after a failed first load), and the inline reads “Wedding tasks”. With no open tasks: the circle shows “0”, the rectangle “All done”, the inline “Wedding tasks done” |

### Behavior

| ID | Area | Pass condition |
| --- | --- | --- |
| TK-OR-1 | Order | Tasks by due date, earliest first (late ones lead); tasks with no date next; tasks more than 14 days overdue last |
| TK-DU-1 | Due line | “2 days late” in deep rose-red (#A3283C light, #FF9C9C dark), “Due today”, “Due tomorrow”, “Due Jan 10” (a date 300 or more days ahead adds its year: “Due Jan 10, 2028”), or “No due date” |
| TK-DN-1 | Done | Tapping Done completes that task in Todoist (complete-tasks with its id) and removes its row at once. If the iPhone asks to confirm, the button reads “Tap again” for 20 seconds, and a second tap completes it. In medium that button turns from an outlined pill into a filled ink pill whose text takes the ground color (ivory on warm ink in light mode, plum-black on light ink in dark mode); in larger sizes only the check’s word changes. A task no longer listed is never sent again |
| TK-LN-1 | Open | Tapping a task’s name opens it in Todoist (https://app.todoist.com/app/task/<id>) |
| TK-ST-1 | States (Home Screen) | Before the first load: “Waiting for Todoist”; after a failed first load: “Tasks not loaded”; no open tasks: “All done”; more than 40: the count reads “40+”; a reply of another shape is an error, never “All done”. With no rows to show, small shows the “Wedding” label and arch badge over “–” (“0” when all done), “tasks left” and that state. Medium and larger show the state as the count, and in place of the rows a rose list icon with “Your Todoist wedding tasks show here” and “Loads from your shared project”, or, when all done, a rose check-circle with “Every wedding task is done” and “New tasks from Todoist show here” |
| TK-CT-1 | Contrast | Every text color reaches 4.5:1 on its background in both modes |
| TK-AX-1 | VoiceOver | Refresh reads “Refresh”; the heart badge reads “Wedding”; the round Lock Screen’s list icon reads “Wedding tasks” |

| ID | Test date | Expected |
| --- | --- | --- |
| TK-TM-1 | Dec 20, 2026 | List header “Wedding · 206 days to go”; rectangle’s third line “206 days to go” |
| TK-TM-2 | Jul 14, 2027 | “Wedding · Wedding day” |
| TK-TM-3 | Jul 15, 2027 | “Wedding · 1 day married” |

## Wedding Website

Not a widget. A website for the couple’s guests that rebuilds the look, feel and function of their current Zola site without Zola (Cameron’s request, Dec 21, 2026). This section is the contract for it; the site is built in small steps (see the pull request that added this section) and each step is checked against these rows. The rows describe what a guest sees and what is stored where, not code. The Zola site is the reference for structure and content only: the new site uses its own code, layout files and fonts, and copies no Zola template, script, logo or branding.

The website is not a widget: it is not on the approved widget list, INV-2 does not apply to it, and no widget lives under `site/`. Its files live only under `site/` (static pages and assets) and `site/worker/` (the RSVP service). Content that is private to guests is described here by kind, never quoted: this file is public.

### Fixed facts

| ID | Invariant | Pass condition |
| --- | --- | --- |
| WS-INV-1 | Wedding facts | Same couple, same days as the Zola site: a multi-day celebration July 12–15, 2027 in Tuscany, Italy, with the wedding itself on Wednesday, July 14, 2027 (agrees with INV-1) |
| WS-INV-2 | Hosting | The pages are static files built from the repository and served by the same Cloudflare Worker as static assets (no Cloudflare Pages project and no `*.pages.dev` address); the RSVP service, admin and the guest passcode gate run on a Cloudflare Worker with a D1 database, and the Worker sits in front of every address on the domain, serving a static file only once the gate lets the request through (WS-GT-1); the domain thecampbellwedding2027.com is bought by Cameron through Cloudflare Registrar. Photos live in a Cloudflare R2 bucket (WS-PH-1), on the free allowance. The only other service is Resend, for email (WS-RS-9, 10), on its free plan. No other host, no database server, no paid service beyond the domain |
| WS-INV-3 | Nothing private in Git | The repository holds no guest names, guest or couple contact details (phone numbers, email addresses), RSVP answers, API token or other secret. Guest data, contact lines and secrets live only in Cloudflare (D1 and Worker secrets). The page text, schedule and FAQ answers are public on the site, so they may live in the repository (WS-PG-9). Photos do not: they live only in Cloudflare R2 (WS-PH-1), never in Git (Cameron, Dec 22). The one exception is the Florence photo of the Wedding Countdown widget (INV-4). A CI check fails a pull request that adds a guest-list or export file (CSV, XLSX, JSON or SQL dump of guests or RSVPs), a `.env` file, a phone number or email address in site content, or a line that looks like a token |
| WS-INV-4 | Passcode site, protected RSVP | The whole site sits behind one shared guest passcode, like Zola’s (Cameron and Jenna, Dec 22; this replaces the Dec 21 “open site” choice): a visitor without it sees only the passcode page (WS-GT-1). There are no per-guest accounts or links, and the invitation carries only the address and the passcode (WS-PG-11). What stays private is guest data: nothing about who has signed up is shown except through the party lookup in WS-RS-1, which needs one guest’s full name or the party’s email address, is rate limited, and reveals only the matching party’s own sign-up (WS-RS-7). Guest names, steak and dietary answers and emails never appear in a page, a script or the repository |
| WS-INV-5 | No gifts | No registry, no buying, no payments, no marking of items, anywhere. The FAQ answers the registry question in words only |
| WS-INV-6 | No tracking | No analytics, ad, social or third-party scripts (the one exception is WS-SC-5) and no cookies other than two signed, HttpOnly, Secure, SameSite=Lax cookies: a short-lived one that remembers which party a guest selected while they answer (WS-RS-7) and one that remembers that the guest entered the passcode (WS-GT-2). Fonts are self-hosted. The only outside requests a page makes are map links the guest clicks and, on the RSVP page only and only when needed, the Cloudflare Turnstile check (WS-SC-5) |
| WS-INV-7 | Free to run | Running the site costs nothing beyond the domain, within Cloudflare’s free plan (R2’s free allowance included, WS-PH-9) and Resend’s free plan (3,000 emails a month, 100 a day) for a guest list of about 100 people |
| WS-INV-8 | Search engines | Every page, file and Worker response sends `noindex` (meta tag and `X-Robots-Tag` header), and `robots.txt` does not disallow anything, because a crawler blocked there never fetches the page and so never sees `noindex`. Separately, the Cloudflare zone’s AI Crawler and Agent access policy for Training is set to Block (a dashboard setting Cameron turns on, so no test covers it); Search and Agent stay on Allow so search engines still see `noindex` and link previews still work |

### Look and feel

| ID | Area | Pass condition |
| --- | --- | --- |
| WS-LK-1 | Palette | White ground (#FFFFFF), dark gray text and accents (#3E3E3E), and no other accent color except two status colors used only for form state: deep red #A3283C for the required-field asterisk and error messages, and green #2E7D5B for the “Will Attend” check mark (both reach 4.5:1 on white, WS-LK-5). The RSVP and other buttons are filled dark gray with white text, square corners, small radius |
| WS-LK-2 | Type | Headings, the couple’s names and the date in a cursive script, large (names about 110px on desktop); body in a classic serif at 16px with 1.6 line height. Both open-licensed lookalikes of Zola’s fonts, self-hosted, with a readable fallback if they fail |
| WS-LK-3 | Layout | Centered column, generous white space. A site title in script at the top, the nav row under it, a thin rule under the nav, a footer with a short line and no Zola mention |
| WS-LK-4 | Responsive | Works from 320px to desktop with no sideways scrolling; below the desktop breakpoint (900px) the nav becomes a hamburger button at the top right that slides a menu panel in from the right, with a close button, a dimmed backdrop, and closing by Escape, a link tap or a backdrop tap. It works under the site’s content security policy (a script file, no inline script or style). Without scripts the nav stays visible as a plain list |
| WS-LK-5 | Contrast | Every text color reaches 4.5:1 on its background |
| WS-LK-6 | Photos | Each page that has a hero or photo slot on Zola has one; photos come from Cameron and Jenna, who upload them in the admin (WS-AD-6); they are never resized or recompressed, have their metadata, including location, removed (WS-PH-4) and carry alt text. Until supplied, a slot shows plain white, never a broken image |
| WS-LK-7 | Motion | Little or none; the countdown ticks, the menu panel slides in and out (WS-LK-4), the Home photo carousel fades between photos (WS-PG-2) and nothing else animates, and `prefers-reduced-motion` stops even that |

### Pages

Nav order and labels, as on Zola: Home, Schedule, Guest Accommodation (Zola’s label spells it “Accomodation”; Cameron chose to fix the spelling), Wedding Party, Wedding Attire, RSVP, Things To Do, FAQs.

| ID | Page | Pass condition |
| --- | --- | --- |
| WS-PG-1 | Nav | The nav shows all eight pages in that order; the current page is underlined; the site title links Home. Each page has its own address (`/`, `/schedule`, `/accommodation`, `/wedding-party`, `/attire`, `/rsvp`, `/things-to-do`, `/faqs`) |
| WS-PG-2 | Home | A photo carousel at the top (below); the two names stacked with an ampersand; the dates and place on one line each; a live countdown to the wedding day, Wednesday, July 14, 2027, in the visitor’s own device time zone: the days are calendar days from the visitor’s today to July 14 (the same number the Wedding Countdown widget shows), and the hours, minutes and seconds are the time left until the visitor’s next local midnight, when the days drop by one; it shows zeros from July 14 on; an RSVP button to the RSVP page; a “Love Story” section with a subtitle and several paragraphs. **Photo carousel:** the photos are the `home` slot (WS-PH-7, at most 8, each with alt text and a focus point), listed by `GET /api/photos?slot=home` (WS-PH-6) and uploaded in the admin (WS-AD-6). Interim, until the Photos build lands: the pages still read an empty `photos` list in `site/content/site.mjs`, which stays only as the build-time fallback and is removed by the pull request that fills the carousel from the Worker. None: no photo slot at all, plain white. One: a single plain picture. Two or more: a carousel that, without scripts, shows only the first photo; with scripts adds Previous and Next buttons, a Pause/Play button and an “n / total” count that stay invisible (as on Zola) and fade in only when the pointer is over the carousel or a control has keyboard focus, so a visitor sees just the photos; it changes photo every 6 seconds with a slow fade, and also moves by the arrow keys or a horizontal swipe. It stops moving while the pointer or keyboard focus is on it or after the visitor pauses it, and never moves by itself with `prefers-reduced-motion`. Only the first photo loads at once, the rest load lazily. Every button has a text label for screen readers and a 44 px target. |
| WS-PG-3 | Schedule | Events grouped under a heading per day, in time order. Each event shows its name and time, and where given a venue, an address with a Map link (opens Google Maps in a new tab), and an attire note. Each event has “Add to calendar”, which downloads an .ics file with the right date, time, time zone (Europe/Rome), title, location and notes |
| WS-PG-4 | Guest Accommodation | A single accommodation block: a heading “House Or Rental”, the villa’s name and address, a sentence on who stays there and for how long (everyone, for the whole stay, so there is nothing to book), and a View button that opens the villa’s own website in a new tab. More accommodation blocks can be added in the admin page (WS-AD-4) |
| WS-PG-5 | Wedding Party | A grid of people, each with a photo slot (the `party:<id>` slot, WS-PH-7), a name and a role; the two couple members first, then parents, then attendants, in the order Zola uses |
| WS-PG-6 | Wedding Attire | One block per event with its look name and a line each for ladies and gentlemen (or a single line); a “Visuals to come” note stays until photos are supplied (the `attire:<id>` slot, WS-PH-7) |
| WS-PG-7 | Things To Do | A ranked list of ten Italian destinations, in this order: Lucca (the wedding city), Amalfi Coast, Bologna, Dolomites, Florence, Lake Como, Milan, Rome, Venice, Verona. Each has a number and name, the region, a one-line description, “Main Attractions”, and a View button that opens that destination’s tourism page in a new tab. The list is content the couple can edit in the admin page |
| WS-PG-8 | FAQs | An accordion, all collapsed at first, opened by click or keyboard, one question per heading, in this order: why elope, expenses, which airport, where to stay, getting from the airport to the villa, dress code (a line per event, as on the Wedding Attire page), other events, how to RSVP, photos at the ceremony, registry, how to reach the couple. Answers keep their paragraphs and bold text. The dress-code answer, the RSVP answer and the registry answer follow the site’s own facts (WS-RS-5, WS-INV-5). Contact lines are `sms:` and `tel:` links |
| WS-PG-9 | Content source | Page text, the schedule, FAQ answers, the wedding party, attire and Things To Do entries are plain content files under `site/content/` in the repository, edited by pull request; each page is built from them with no page text hard-coded in code. Personal contact lines (the phone numbers in the FAQ, any email) are not in the repository: they are settings in the admin page (WS-AD-4) and the pages read them from the Worker. The Worker serves them, with the RSVP deadline, at `GET /api/site-settings` (public, read only, never cached); the FAQs page fills its contact lines and deadline text from it with a small script, and the page reads fine without it. Contact numbers become `tel:` and `sms:` links. Until Cameron supplies a page’s text (the Love Story, schedule events, accommodation, attire, FAQ answers, tourism links, the rest of the wedding party), that part shows a short “coming soon” line or is left out, never made-up text. Photos are not content files (interim, until the Photos build lands: the empty `photos` list in `site/content/site.mjs` and its tests stay, and the pull request that reads photos from the Worker removes them together): they are uploaded in the admin and stored in R2 (WS-PH-1 to WS-PH-9). `site/` also holds a sample content set of made-up people and contact lines for tests |
| WS-PG-10 | Not found | An unknown address shows a friendly page with a link Home |
| WS-PG-11 | Invitation link and QR code | Invitations go out by physical mail in January 2027 with one static QR code, or the plain address, that opens the site (thecampbellwedding2027.com). The address never changes and is the same for every guest; there are no per-guest links or codes, and one passcode (WS-GT-1) is the same for every guest and is printed on the invitation. A guest enters the passcode, opens the RSVP page and registers their party or finds it again (WS-RS-1) |
| WS-PG-12 | Travel information coverage | Everything a guest needs to get to the villa is on the site, across Guest Accommodation (WS-PG-4) and the FAQs (WS-PG-8), and the spec’s content check lists it: what guests pay for and what the couple cover (flights and the transfer to the villa on arrival day are the guest’s; the stay, meals and scheduled events are covered); the airports to fly into, with distance and drive time to the villa, ordered by closeness (a nearest pair, a farther pair for the widest choice of flights); private transfers with a cost range and a suggestion to share one; the cheaper train and bus option to the nearest city, then a short taxi; the villa’s amenities; the arrival day and check-in time (Schedule); and a promise of more travel tips closer to the date. The numbers and names are site content (WS-PG-9), not part of this file |

### RSVP

The RSVP is a **party sign-up** (Cameron and Jenna, Dec 22): guests register their own party; the couple do not keep a guest list. A **party** is one group of people who answer together and share one email address; a **guest** is one person in a party, children included, and belongs to exactly one party. Each guest has a name, an optional dietary note and a steak temperature. Registering means the party’s guests are coming to the whole celebration; there is no separate attending / not attending answer. Parties find themselves again by any guest’s full name or by the party’s email address. Rows marked **seen** match screens of the Zola RSVP that Cameron captured; the sign-up itself replaces Zola’s per-guest attending answers.

Earlier version: before Dec 22 the couple entered a guest list in the admin page and guests looked up their name as printed on the invitation and answered attending or not. That is removed. The database tables it used stay, unused and unchanged, so nothing already saved is lost; they are dropped only by a later change that Cameron approves. A party from that list is still found by name and can sign up like any other.

| ID | Area | Pass condition |
| --- | --- | --- |
| WS-RS-1 | Register or find your party | The RSVP page offers two things: a **Register your party** button, and a **Find your party** form with one box, “Guest name or party email”, and a Find my party button. A query containing `@` is matched against the parties’ email addresses; anything else is matched against the guests’ names. Matching ignores case, accents and extra spaces and is otherwise exact, never partial or fuzzy. Exactly one matching party shows “Select your party below or try searching again” with that party’s guest names stacked and a Select button; no match, or more than one party (two parties can contain the same name), shows the same page with a line suggesting the party’s email address or registering, and never says who has or hasn’t signed up. Anyone with the site can register a party; finding a party is the only way back into one. The safeguards are those of WS-RS-11 (rate limits, one exact match, the whole address never shown), and later WS-SC-5 (not built yet) |
| WS-RS-2 | Sign-up form | The form (`/api/rsvp/new`, and the same form filled in when editing) makes clear that it covers the whole celebration (a heading line such as “Registering covers the whole celebration, July 12–15, 2027” and one card listing the days and events in order, names and times only). It has one required **party email** box, then one block per guest with a required name (at most 100 characters), a required **steak temperature** (Rare, Medium rare, Medium, Medium well, Well done, or “I won't be having steak”) and an optional dietary restrictions box (at most 300 characters). Buttons: **Add another guest** (adds a blank block and saves nothing), **Remove** on each block when there is more than one, and **Submit**. A party has 1 to 10 guests; children are guests like anyone else. Everything works without scripts, and the form needs no script of its own |
| WS-RS-3 | Checks | A submit is refused with a clear message, a 400, and nothing saved, when: the email is missing or not a plausible address (`name@domain.tld`, at most 200 characters, no spaces or control characters); a guest has no name, or a name over 100 characters; a guest has no steak choice or one that is not in the list; a dietary note is over 300 characters; there are no guests or more than 10; or the email already belongs to another party (the message does not say whose). What was typed stays in the form. Text is stored as typed apart from trimmed spaces and removed control characters. Zola’s travel-credit question, any question that asks for payment details, a plus-one box and a free message to the couple are not offered. The extra RSVP questions of the earlier version (an admin setting) are gone |
| WS-RS-4 | Summary | After Submit, and whenever a signed-up party returns, the page shows “Your RSVP Response”: the whole-celebration card, the party email in masked form (`j***@example.com`), then one row per guest with the name, the steak temperature, and the dietary note if any, and an Edit RSVP button (until the deadline, WS-RS-5). Right after a submit it also shows “Thank you! Your party is registered.” A “Not you? Search again” button forgets the party on this device (WS-RS-12) |
| WS-RS-5 | Edit and deadline (proposed after the deadline) | The deadline is March 14, 2027, through 11:59 pm US Eastern. Until then a new party can register, and a party can come back, find itself again and use Edit RSVP, which opens the form filled with its saved guests and notes, as often as it likes: it can change names, steak and dietary notes, add and remove guests, and change the email (the address on file is never put back in the box; leaving the box blank keeps it). After the deadline: a signed-up party still sees its summary but Edit RSVP is replaced by “RSVPs closed on March 14. To make a change, please contact us” with the contact lines saved in the admin settings (WS-AD-4; until some are saved, the message links to the FAQs page instead); a new party sees the same closed message instead of the form. The admin page can reopen a single party for a number of days the admin sets (a late change) and can move the deadline for everyone. The deadline is a setting and the FAQ’s RSVP deadline text follows it. There is no tracking of who has not replied: the couple do not know who is invited |
| WS-RS-6 | Storage | Each party (email, when it signed up, when it last changed) and each guest (name, steak temperature, dietary note, order) are stored in D1; every save replaces the party’s guests and email as submitted and adds a row to a history of changes (the whole party as saved, with its time). Changing a guest keeps their row; removing a guest deletes it. Nothing about RSVPs is written to Git or logs. The tables of the earlier version are left as they are (see the RSVP introduction) |
| WS-RS-7 | Safety | Server-side checks only trust the party found in step 1 or just registered (kept in the signed cookie of WS-INV-6, which lasts two hours); a party cannot read or change another party, and a submit that names a guest id outside the party is refused; every input is length-limited; the find step and the form work without scripts and fail safe. What a guest can learn from a successful find is the party’s guest names, steak temperatures and dietary notes and a masked email, which is the trade-off of finding a party by a name: anyone who knows one guest’s full name can open that party, so the protection today is the rate limits of WS-RS-11; the bot check (WS-SC-5) is a later step, and a site-wide passcode, if the couple add one, is its own row |
| WS-RS-8 | Accessible form | Every field has a label, required fields are marked and announced, errors are announced, the whole flow works by keyboard |
| WS-RS-9 | Party email | The email is collected, required, and used to find the party again and, in a later step, for notifications to the party. This step sends nothing. It is stored only in D1, shown to guests only in masked form, shown in full to the admin, and never used for marketing, and never given to anyone else. A later step sends the email copy and update emails through Resend (WS-INV-2); if sending fails the sign-up is still saved |
| WS-RS-10 | Email to the couple | Each time a party submits or edits, an email goes to the couple’s addresses (a setting) saying which party signed up or changed, with the guests’ names and what changed, with no dietary text and no guest email address; this is a later step and not built yet. A burst of edits by one party in 10 minutes sends one email. If sending fails nothing is lost: the admin page shows every response |
| WS-RS-11 | Party lookup service | The Worker answers `POST /api/lookup` with a JSON `{"query": "…"}` (at most 200 characters; a plain form post with the same field also works and returns a page). Matching is done in D1: a query with an `@` against each party’s email, otherwise against each guest’s name, after folding case, accents and extra spaces (and trimming an email), exact otherwise. Exactly one matching party returns `{found: true, party: {id, names}}` (an opaque party id and its guests’ names in order); no match and more than one party return the same `{found: false}`. Over the limits of WS-RS-1 it returns 429 with `Retry-After`: no more than 10 lookups a minute per visitor, a pause of an hour after 30 failed lookups in an hour from one visitor, and a site-wide cap of 300 lookups an hour. Limits are counted in D1 per visitor, where a visitor is a salted hash of the address, never the address itself, and attempts older than two hours are deleted. The schema (parties with email, guests with steak and dietary note, history, attempts) is built by D1 migrations in `site/worker/migrations/` that only add; the repository holds no guest names, and tests use made-up names or emails inline |
| WS-RS-12 | RSVP service pages | The Worker serves the sign-up as ordinary pages under `/api/rsvp`: `GET /api/rsvp/new` the blank form (or the closed message after the deadline); `POST /api/rsvp/new` registers a party (a form post, or JSON `{email, guests: [{name, steak, dietary}]}`), sets the party cookie and goes to the summary; `GET /api/rsvp` shows the summary for a signed-up party, the form for an earlier guest-list party that has not signed up, or the closed message (WS-RS-5); `GET /api/rsvp/edit` the form filled in while the RSVP is open; `POST /api/rsvp` saves changes to the party in the cookie (the same body, with an `id` on each guest it keeps; a guest not listed is removed) and replaces its guests; `POST /api/rsvp/forget` clears the cookie. With no valid cookie these pages send the visitor back to `/rsvp`. A POST that is not from the site (WS-SC-4) gets 403 and a closed RSVP refuses a save with 403 |

### Admin

| ID | Area | Pass condition |
| --- | --- | --- |
| WS-AD-1 | Sign-in | An admin address behind Cloudflare Access (free plan) allows only Cameron and Jenna’s listed email addresses; no admin password is stored by the site |
| WS-AD-2 | Parties | The couple keep no guest list. A **Parties** screen shows every party that signed up, oldest first: its guests with each steak temperature and dietary note, its email in full, and the time of its last change; totals at the top (parties, guests, a count per steak temperature, guests with a dietary note). The admin can reopen a party (WS-RS-5) and delete a party (after a confirmation), and cannot add or edit one: only the party edits its own sign-up. A row from the earlier guest list that has not signed up is shown with its names and a note, left out of the totals, and can be deleted. Guest names and emails live only in D1, never in Git |
| WS-AD-3 | Export | A Download CSV link gives one row per guest of the parties that signed up: party number, guest name, steak temperature, dietary note, party email, signed-up time, last change time and reopened-until time. There is no reply tracking, nudge list or no-reply filter, because the couple do not hold a list of who is invited |
| WS-AD-4 | Contact lines and settings | Edit, without a deploy: the contact lines shown in the FAQs, the RSVP deadline, and the addresses that get the couple’s notices (WS-RS-10). Built so far: the deadline and the contact lines (shown in the closed-RSVP message, WS-RS-5, and on the FAQs page, WS-PG-8); the notice addresses come with a later step. Page text and the schedule are changed by pull request (WS-PG-9); photos are uploaded in the admin (WS-AD-6) |
| WS-AD-5 | Admin service pages | The admin is served by the Worker under `/api/admin` (the Cloudflare Access application covers the path `/api/admin`), as ordinary pages that work without scripts (the only script, served from `/api/admin/admin.js`, asks before a delete). Every request first needs a valid Access token (WS-SC-1): the Worker checks its signature against the team’s published keys, issuer, audience, expiry and that its email is on the admin list, and answers 401 otherwise; with the Access settings missing it answers 503 and stays closed. The Access team domain, application audience and the admin email list are Worker secrets, never in Git. Screens: `GET /api/admin/parties` (the list and totals), `GET /api/admin/parties.csv`, `POST /api/admin/parties/reopen` (a party id and 0 to 60 days; 0 closes it again), `POST /api/admin/parties/delete`, and `GET`/`POST /api/admin/passcode` (the guest passcode, WS-GT-6), and `GET`/`POST /api/admin/settings` (the deadline date and up to five contact lines of at most 200 characters; a bad value is refused and nothing changes). `GET /api/admin` goes to the Parties screen. Contact lines are plain text, shown to guests only in the closed-RSVP message and the FAQs |
| WS-AD-6 | Photos | A Photos screen under `/api/admin/photos` (an ordinary page that works without scripts, WS-AD-5): every slot (WS-PH-7) with its photos shown as small previews; Upload (choose a file, the slot and the alt text), edit alt text and focus point, move a photo up or down, replace, delete with a confirmation; the space used and the photo count (WS-PH-9). Uploaded photos are stripped as in WS-PH-4 before they are stored, and the screen says so. Built in steps: storage and metadata removal first, then the screen, then the pages that show photos |

### Photos

Cameron, Dec 22, 2026: website photos are not stored in GitHub; they live in Cloudflare file storage (R2), are uploaded in the admin, lose their metadata but never any quality. Tests use made-up images only. Built so far: the bucket (created by the deploy workflow), the `photos` table, the metadata removal, the storage functions and the two public routes; the admin Photos screen (WS-AD-6) and the pages that show photos come next.

| ID | Area | Pass condition |
| --- | --- | --- |
| WS-PH-1 | Storage | Every website photo is an object in one private Cloudflare R2 bucket, `campbell-wedding-photos`, reached only through a binding of the Worker. The bucket has no public address (no r2.dev address, no custom domain). No photo file is in Git: the repository holds no image under `site/` (the widget’s Florence photo under `assets/` is the only picture file, INV-4), and the `site-guard` CI check fails a pull request that adds one (`.github/scripts/site-guard.mjs`) |
| WS-PH-2 | Records | A D1 table `photos` holds one row per photo: an opaque id, its public file name (the R2 key is `p/` plus that name), content type, size in bytes, width and height in pixels when the file says so, the slot it belongs to (WS-PH-7), its position in the slot, alt text, a focus point (horizontal and vertical percentages, default 50 and 50) and when it was added. No original file name, camera or location detail is kept. Rows are made and changed only through the admin (WS-AD-6) |
| WS-PH-3 | Upload | The admin accepts JPEG, PNG and WebP, up to 25 MB each, and decides the type from the file’s own bytes, not its name. The object is stored under a random key (`p/<random>.<ext>`). A file of another type, over the limit, empty or unreadable is refused with a plain message and nothing is stored |
| WS-PH-4 | Metadata removed, nothing else changed | Before storing, the Worker removes every metadata block and re-encodes nothing: the compressed picture data stay byte for byte as uploaded, so quality, size in pixels and colors are unchanged. JPEG: all EXIF (including GPS, camera, date and thumbnail), XMP, IPTC and comment segments go; the color profile stays; if the file said it should be rotated, a minimal EXIF holding only that orientation stays so the picture still shows upright. PNG: text, EXIF and time chunks go. WebP: the EXIF and XMP chunks go. A file that cannot be read this way is refused, never stored as is. Tests plant GPS and camera data in made-up images and check that none of it survives and that the picture data are identical |
| WS-PH-5 | Serving | `GET /api/photos/<key>` (read only, behind the guest passcode, WS-GT-1) streams the stored object with its content type, `X-Content-Type-Options: nosniff`, `X-Robots-Tag: noindex, nofollow` (WS-INV-8) and `Cache-Control: public, max-age=31536000, immutable` (a key is never reused); an unknown key is a 404; there is no listing of the bucket. Photos are same-origin, so the content security policy (WS-SC-2) does not change |
| WS-PH-6 | Photo list | `GET /api/photos?slot=<slot>` (read only, behind the guest passcode, WS-GT-1, cached for at most a minute) returns the slot’s photos in order as JSON, each with `src`, `alt`, `focus` and the pixel width and height when known, and nothing else. Pages that show photos fill them from this list with a small script served from the site (no inline script), and until it answers, or if it fails or the slot is empty, the slot is plain white, never a broken image (WS-LK-6) |
| WS-PH-7 | Slots | Three kinds of slot: `home` (the Home carousel, WS-PG-2, up to 8 photos), `party:<id>` (one photo for a Wedding Party person, WS-PG-5) and `attire:<id>` (the photos of one Wedding Attire event, WS-PG-6). The slot ids come from the content files, so a pull request that adds a person or event adds its slot; the admin lists every slot with its photos |
| WS-PH-8 | Alt text and focus | Every photo needs alt text before it can be saved and the admin says so; alt text is shown only as text (WS-SC-3). The focus point sets which part stays visible when a picture is cropped to fit its slot (CSS `object-position`), and defaults to the middle |
| WS-PH-9 | Free allowance | A guest-facing site of about 60 photos fits the R2 free allowance (10 GB stored, 1 million writes and 10 million reads a month, no charge for data out). The admin shows the space used and the photo count, and warns at 8 GB or 60 photos. Photos are shown at their uploaded size with no resizing (Cameron: no loss of quality), so every picture below the first loads lazily |
| WS-PH-10 | Safe handling | Every photo change comes through the admin, behind Cloudflare Access (WS-SC-1) and the same-origin check (WS-SC-4); the guest routes in WS-PH-5 and WS-PH-6 can only read. Deleting a photo removes its object and its row; replacing one stores a new key and then removes the old. A failed upload leaves no row and no object. Nothing about uploads is written to logs |


### Security

Free protections for the RSVP service and admin (Cameron, Dec 21). They add to WS-INV-3, WS-INV-4, WS-RS-7 and WS-AD-1 and are built into the step each belongs to. Tests use made-up data only.

| ID | Area | Pass condition |
| --- | --- | --- |
| WS-SC-1 | Admin enforced in the Worker | Cloudflare Access (WS-AD-1) is the sign-in; the Worker also checks the Access token on every admin page and admin request, and refuses (401) any request without a valid one, including a request sent straight to the Worker’s own address. The site keeps no admin password and no second login |
| WS-SC-2 | Security headers | Every page and every Worker response sends a Content-Security-Policy that allows only the site’s own files (no inline script, no `eval`; `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`), `Strict-Transport-Security` of at least one year with subdomains, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, a strict `Referrer-Policy` and a `Permissions-Policy` that turns off camera, microphone and location. The one exception is WS-SC-5 on the RSVP page |
| WS-SC-3 | Guest input is text, never HTML | Guest names, dietary notes, emails and every admin setting are shown only as text, in pages, the admin tables and emails; a name such as `<script>x</script>` appears literally and runs nothing. The CSV export (WS-AD-3) prefixes any cell that starts with `=`, `+`, `-` or `@` so a spreadsheet never runs it as a formula |
| WS-SC-4 | Requests must come from the site | Every request that changes anything (RSVP submit, email copy, all admin changes) must come from the site’s own address: the Worker refuses (403) one whose `Origin` or `Sec-Fetch-Site` shows another site, and one whose body is not the expected JSON or form type. The party cookie (WS-INV-6) is signed, HttpOnly, Secure and SameSite=Lax; a cookie that is missing, altered or expired selects no party |
| WS-SC-5 | Bot check on the party lookup | A later step, not built yet: Cloudflare Turnstile (free, invisible, no cookies) is required on the party lookup after 3 failed lookups in an hour from one visitor, in addition to the rate limits in WS-RS-1; the Worker verifies the Turnstile answer on the server and a missing or failed one is treated as a failed lookup. Before that the lookup works without scripts (WS-RS-7). The Turnstile script and frame load only on the RSVP page, only when needed, and are the only third-party content the site ever loads (WS-INV-6 otherwise stands) |
| WS-SC-6 | Clean email fields | Before anything goes into an email header (To, Reply-To, Subject, From name), line breaks and other control characters are removed and the value is length-limited; a guest’s email must be one valid address, never a list. Subjects are fixed text and never contain guest input. Email bodies show guest text as plain text (WS-SC-3) |

### Guest passcode

Added Dec 22 (Cameron and Jenna: “password protect the site for all guests, similar to Zola”). The passcode is a setting in the admin page, saved only in D1 as a salted hash, never in Git. Tests use made-up passcodes only.

| ID | Area | Pass condition |
| --- | --- | --- |
| WS-GT-1 | Whole site behind the passcode | The Worker answers every address on the domain. Without a valid guest cookie (WS-GT-2) it serves nothing from the site, whichever address the request arrives on (the static files are the Worker’s own assets, with `run_worker_first` on so that no file is served ahead of the gate, WS-INV-2): a page address asked for with GET or HEAD redirects (303) to `/unlock?next=<the address asked for>` and any other request to a page address, and any `/api/` address, other than the admin and the unlock address, answers 401 `{"error":"passcode_required"}`; the static pages, calendar files, scripts, photos (WS-PH-*), RSVP routes and `/api/site-settings` are all behind it, enforced by the Worker, not by hiding things in the page. Open without the passcode: `/unlock`, `POST /api/unlock`, `/style.css`, `/js-flag.js`, `/robots.txt` and `/fonts/*` (what the passcode page needs). The admin (`/api/admin`) is not behind the passcode; it keeps its own Cloudflare Access sign-in (WS-AD-1, WS-SC-1). With the database or Worker secret missing, the Worker answers 503 and serves nothing |
| WS-GT-2 | Unlock | The `/unlock` page, in the site’s look with no menu, asks “Please enter the passcode from your invitation…” in a password box with a Submit button, and works without scripts (a form post to `/api/unlock`, or JSON `{"passcode": "…"}`). A right passcode (case, accents and extra spaces ignored) sets one signed cookie `__Host-guest` (HttpOnly, Secure, SameSite=Lax) tied to the passcode’s version and good for 90 days, then goes on (303) to the `next` page, which must be a path on this site (never another address, never `/unlock`); a wrong one shows “That passcode isn’t right” (401) and keeps `next`. A cookie that is missing, altered, expired or made for an earlier passcode lets nobody in. A POST not from the site or with another body type gets 403 (WS-SC-4) |
| WS-GT-3 | Closed until set | Until the admin has saved a passcode, nobody gets in: `/unlock` shows “Coming soon” (503), no passcode is accepted, and every other address behaves as in WS-GT-1. The couple preview the site by saving a passcode |
| WS-GT-4 | Guess limits | No more than 10 passcode tries a minute per visitor, and after 20 wrong tries in an hour from one visitor, tries pause for an hour; a site-wide cap of 600 an hour also applies. Over a limit the answer is 429 with `Retry-After`, even for the right passcode. Counted in D1 per visitor (a salted hash of the address, never the address); tries older than two hours are deleted |
| WS-GT-5 | Stored safely | The passcode is saved only as a salted SHA-256 hash with a random salt, plus a version number and the change time, in the `settings` table; it is never shown again, logged or written to Git. Saving a new passcode raises the version, which signs every guest out until they enter the new one |
| WS-GT-6 | Admin screen | `GET`/`POST /api/admin/passcode` (a “Passcode” link in the admin bar) says whether a passcode is set and when it changed, and takes a new one of 4 to 64 characters with no control characters; a bad one is refused and nothing changes. There is no way to turn the passcode off |
| WS-GT-7 | Same safety rules | Every gate page and answer carries the security headers (WS-SC-2) and `noindex`; on the guest page the passcode is typed into a password field; on the admin screen the box shows what the couple type, so they can see what they set; it is never put in an address and never shown again once saved |
| WS-GT-8 | Content in the repository | The passcode does not hide the repository: the page text, schedule and addresses in `site/content/` are public in Git and its history (WS-PG-9). Cameron decided (Dec 22) to keep the repository public for now and to move addresses, the schedule and guests into the admin page in later steps; until then the passcode protects the live site only |

### Checks

| ID | Area | Pass condition |
| --- | --- | --- |
| WS-CK-1 | Tests | `npm test` covers the pure logic (name matching and its rate limit, .ics output, countdown, the RSVP deadline and reopen rule, the email text, the secrets and guest-file check) with made-up data only |
| WS-CK-2 | CI | A GitHub Actions job (public repo, free runners) runs the tests, builds the site and runs the WS-INV-3 check on every pull request |
| WS-CK-3 | Deploy | The Worker and the pages it serves deploy together from `main` only: the workflow builds `site/dist`, then deploys the Worker with it. There is no other deploy and no other address that serves the pages: no Pages project (no workflow creates or deploys one) and no `*.pages.dev` address, and the `*.workers.dev` address answers through the same gate (WS-GT-1). Per-pull-request preview deployments are not part of this row; they come with the separate development-site step |
| WS-CK-4 | Lighthouse | Accessibility and best-practices scores of 95 or more on each page at mobile size, on the sample content |

## Validation process

Every change runs these steps, and nothing is published until the validator passes it and Cameron has merged the pull request.

1. The builder agent writes the change, updates any spec rows the change deliberately alters, and runs `check.mjs` until it is clean.
2. A separate validator agent starts fresh. It gets only this spec, the candidate `widget.js` and `widget.json` of each widget, the tests, the diff, and the instruction to check every ID. It does not see the builder’s reasoning or the change request.
3. The validator renders every size of each widget on every test date, checks each ID, and returns a pass/fail table with evidence for any failure.
4. Any failure goes back to the builder. After a fix, a new validator agent runs the full spec again.
5. Once all IDs pass, Cameron reviews and merges the pull request. Only then does the builder publish a new version of that widget’s own artifact from the files on main, and add the version to its `changelog/` entry.

The validator and its workflow change only in pull requests that change no widget or website file, so a builder never edits the validator that judges its own work.
