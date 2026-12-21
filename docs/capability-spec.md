# Wedding countdown widget capability spec

Dec 20, 2026 · @Cameron Campbell

This file is the source of truth for the widgets’ capabilities. Every change to it is made by pull request to this repository. The Claude Doc of the same name is a retired copy. Changes are recorded in `changelog/` (older ones in `CHANGELOG.md`), not here.

## Purpose

This spec lists every capability of the couple’s widgets, each with an ID and a pass condition. Any change to a widget must keep every capability passing unless the change deliberately alters it, in which case this spec is updated in the same change.

Only the widgets on this approved list may exist. Adding a widget means adding a row here first, in a change that touches no widget code, and Cameron approves it by merging that change.

| Widget | Files in the repository | Artifact | Spec section |
| --- | --- | --- | --- |
| Wedding Countdown | widget/ | [Wedding Countdown](https://claude.ai/artifact/K3hb9iq4p6nx5YwbpRAUe1) (slug 9224ff45-a0cd-4548-ac1f-f716665d6ef6) | Every section below unless marked otherwise |
| Wedding Tasks | tasks-widget/ | [Wedding Tasks](https://claude.ai/artifact/PwdEw3NmZcMwWBpQdEL2AQ) (slug b9c98c44-5b2b-4504-bc5c-5aab035635cd) | Section “Wedding Tasks widget” (TK-* IDs) |
| Wedding Countdown | widgets/countdown/ | [Wedding Countdown](https://claude.ai/artifact/K3hb9iq4p6nx5YwbpRAUe1) (slug 9224ff45-a0cd-4548-ac1f-f716665d6ef6) | Every section below unless marked otherwise |
| Wedding Tasks | widgets/tasks/ | [Wedding Tasks](https://claude.ai/artifact/PwdEw3NmZcMwWBpQdEL2AQ) (slug b9c98c44-5b2b-4504-bc5c-5aab035635cd) | Section “Wedding Tasks widget” (TK-* IDs) |

The `widgets/countdown/` and `widgets/tasks/` rows are the new homes (Cameron, Dec 21, 2026). The `widget/` and `tasks-widget/` rows stay only until the files move, then a list-only change removes them.

Wedding Tasks exists because a widget with a connector can’t load the couple’s photo, so the Todoist task list can’t live in Wedding Countdown (Cameron’s decision, Dec 21, 2026). The rows below describe Wedding Countdown, except INV-2, which covers every widget on the list.

Two separate agents work from it. A builder agent makes the change. A validator agent that never saw the builder’s work reads only this spec and the widgets’ files, then reports pass or fail for each ID. The spec describes behavior a person sees, not code, so it stays valid if the code is rewritten.

## Fixed facts and invariants

| ID | Invariant | Pass condition |
| --- | --- | --- |
| INV-1 | Wedding date | The date is Wednesday, July 14, 2027, everywhere it appears |
| INV-2 | Approved widgets only | Only widgets on the approved list above exist, each in its own folder under its listed name. A change to a widget publishes a new version of that widget’s own artifact; no widget is replaced by a new artifact, and no artifact is made for a widget that isn’t on the list. A row is added to the list only in a change that touches no widget code. The change that first adds a listed widget’s folder also adds its spec section and tests. Exception: the validator’s self-test cases in `.github/validator-selftest/cases/*.patch` plant a deliberate bug, including an unlisted widget, as patch text. The self-test applies them only to a scratch copy, never to the repository, so they are not widgets and are not an INV-2 failure; a widget file anywhere else still is |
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

## Validation process

Every change runs these steps, and nothing is published until the validator passes it and Cameron has merged the pull request.

1. The builder agent writes the change, updates any spec rows the change deliberately alters, and runs `check.mjs` until it is clean.
2. A separate validator agent starts fresh. It gets only this spec, the candidate `widget.js` and `widget.json` of each widget, the tests, the diff, and the instruction to check every ID. It does not see the builder’s reasoning or the change request.
3. The validator renders every size of each widget on every test date, checks each ID, and returns a pass/fail table with evidence for any failure.
4. Any failure goes back to the builder. After a fix, a new validator agent runs the full spec again.
5. Once all IDs pass, Cameron reviews and merges the pull request. Only then does the builder publish a new version of that widget’s own artifact from the files on main, and add the version to its `changelog/` entry.

The validator and its workflow change only in pull requests that change no widget, so a builder never edits the validator that judges its own work.
