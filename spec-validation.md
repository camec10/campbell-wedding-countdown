VERDICT: FAIL

Candidate: branch add-spec-validator, head 54853a66b7b232ebb10e28c7272f1bc9fd72d612, base origin/main. No check.mjs report was provided.

The diff changes no widget, spec or test-assertion file. It touches `.claude/agents/spec-validator.md` (new), `.github/CODEOWNERS` (new), `.gitignore`, `CLAUDE.md`, `README.md` and `test/render.mjs` (new). `npm test` passes 25/25 in America/New_York and in Asia/Tokyo. The FAIL comes from LK-3: muted text in light mode, a fault already present in the widget that the existing LK-3 test does not check.

| ID | Result | Evidence |
| --- | --- | --- |
| INV-1 | PASS | Every render on all 7 test dates shows "Jul 14, 2027", "July 14, 2027", "Wednesday" and "July 2027" with the 14th circled. widget.js:2 `[2027, 7, 14]`. |
| INV-2 | PASS | The diff does not touch `widget/` and creates no artifact or second widget file. The slug can't be confirmed from these files (see Findings). |
| INV-3 | PASS | widget.json `"name": "Wedding Countdown"`. |
| INV-4 | PASS | widget.json has hosts [], location false, settings [], connector null. No fetch and no URL in widget.js. No photo. |
| INV-5 | PASS | `initialState: {}`, and timeline entries carry `state: {}`. Two renders on the same date are identical (test). |
| INV-6 | PASS | Counts come from the calendar day in ctx.timeZone (widget.js:8-18). The test checks that the same instant shows 207 in New York and 206 in Tokyo. The full render on 2026-12-20 is identical in New York and Tokyo. |
| INV-7 | NOT RUN | No check.mjs report was provided. |
| SM-1 | PASS | "Wedding" top left, "Married" on 2027-07-15 and 2028-07-14. |
| SM-2 | PASS (drift) | 32x42 rose arch top right with a filled heart. The heart is #FFFFFF in light mode but #1E1A1B in dark mode, and the spec says "white". |
| SM-3 | PASS | Count is 34pt bold, the largest text, with "days to go", "day to go", "is the day", "day married" or "days married" under it. |
| SM-4 | PASS | "Jul 14, 2027" is last, at 13pt. |
| MD-1 | PASS | 100x122 rose arch on the left holds the count and its unit, #FFFFFF in light mode and #1E1A1B in dark mode. |
| MD-2 | PASS | "Our wedding" / "July 14, 2027" / "Wednesday". "Married on" after the day. |
| MD-3 | PASS | "29 weeks, 3 days" on Dec 20 and "1 week" on Jul 7. Hidden on Jul 8, Jul 13, Jul 14, Jul 15 and in 2028. |
| LG-1 | PASS | 112x130 arch with the count at 48pt, beside label, weekday, full date and weeks, in that order. |
| LG-2 | PASS | Six months out Jan 14, 100-day mark Apr 5, One month out Jun 14, One week out Jul 7, Wedding day Jul 14. |
| XL-1 | PASS | Same content as Large, plus the "July 2027" calendar (Sun-first, Jul 1 on Thursday). |
| XL-2 | PASS | Only the 14th has a Circle (rose fill, bold #FFFFFF/#1E1A1B text). Other days are plain. |
| IP-1 | PASS | Two columns: left has hero and calendar, right has 7 milestones. |
| IP-2 | PASS | Dec 26, Jan 14, Apr 5, May 25, Jun 14, Jul 7, Jul 14, in date order. |
| LS-1 | PASS | Filled heart over "206", and "Today" (13pt, minScale 0.6) on Jul 14. |
| LS-2 | PASS | "Wedding" / "206 days to go" / "Jul 14, 2027". |
| LS-3 | PASS | "206 days to the wedding" and "1 day to the wedding" (singular). |
| MS-1 | PASS | The next milestone has a filled rose heart and a semibold name on every date. |
| MS-2 | PASS | Passed milestones have a check icon and muted (#2A24269E/#F4EEEA8C) name and date. The muted color itself fails LK-3. |
| MS-3 | PASS | Future milestones have a regular heart in gray (#2A2426B3/#F4EEEAB3). |
| TM-1 | PASS | "206" and "days to go", "29 weeks, 3 days". Next is 200-day mark on iPad and Six months out on Large and XL. Same in Tokyo. |
| TM-2 | PASS | "7", "days to go", "1 week". Next is One week out. |
| TM-3 | PASS | "6", no weeks line in any size. |
| TM-4 | PASS | "1" and "day to go" in every size. Rectangular shows "1 day to go". |
| TM-5 | PASS | "Today" and "is the day". Inline shows "Wedding day!". Next is Wedding day. |
| TM-6 | PASS | "1" and "day married". Labels are "Married" and "Married on". All milestones show checks. |
| TM-7 | PASS | "366" and "days married" at 48pt (Large) or 34pt (Medium) in the arch. "Today" and "1000" drop to 28pt. By the arch geometry the count fits inside the arch. |
| TM-8 | PASS | Timeline entries are 00:00:01 on each of the next 3 local midnights in New York and Tokyo, including across both 2027 DST changes. refreshMinutes is 720. |
| LK-1 | PASS | GROUND #FBF6F1, INK #2A2426, ROSE #B4566A (widget.js:27-28). |
| LK-2 | PASS | #1E1A1B ground, #F4EEEA ink, #E59AAA arch. Every color is a light/dark pair. |
| LK-3 | FAIL | Light-mode MUTED text (#2A24269E on #FBF6F1, composites to about 4.28:1) is below 4.5:1. It is used for 15pt regular passed-milestone names and dates, and for 13pt calendar weekday headers. Other pairs: ink/ground 14.18 (light) and 14.99 (dark); gray/ground 5.50 and 7.93; muted/ground 4.28 and 5.33; on-arch text 4.69 and 7.82. |
| LK-4 | PASS | On every Home Screen size the count is the largest text and `accentable: true`. |
| AX-1 | PASS | Milestone icons are labeled Passed, Next or Ahead. The small badge and circular heart are labeled "Wedding". |
| AX-2 | PASS | No Button, Toggle, Link, action or url. |

## Findings
- **LK-3 FAIL (fault already in the widget, not caught by tests).** widget/widget.js:27 sets `MUTED = P("#2A24269E", "#F4EEEA8C")`. In light mode this gives about 4.28:1 on #FBF6F1, which is under 4.5:1 for text under 20pt. It is used at widget.js:52-53 (15pt passed-milestone name and date) and widget.js:62 (13pt weekday headers). Fix: raise the light alpha to at least `A3` (about 4.54:1), for example `#2A2426A3`, or use a solid color that reaches 4.5:1. Then re-run the spec.
- **The LK-3 test is too narrow.** test/spec.test.mjs:204-211 checks only ink on ground and on-arch text. It does not check GRAY or MUTED text after alpha compositing. Add those pairs so this can't pass silently again. The change log's "40 of 40 pass" baseline did not see this.
- **Drift, SM-2:** the spec says "filled white heart", but in dark mode the heart is plum-black #1E1A1B (widget.js:89, `color: ON`). Reword SM-2 like MD-1 ("white in light mode and plum-black in dark mode").
- **Drift, TM-8 vs widget.json:** widget.json has `"updates": [{"kind": "clock", "every": 1440}]` (daily), while widget.js:83 has `refreshMinutes: 720` and the spec says reload every 12 hours. Make the manifest match, or say in the spec which value is authoritative.
- **Behavior no spec row describes (already present, not new in this diff):** after the wedding, inline reads "N day(s) married" (widget.js:115, for example "1 day married" and "366 days married"). LS-3 and TM-6 don't describe the inline wording after the day, and no test covers it. Add it to TM-6/LS-3 with a test.
- **Layout risk (minor):** the Medium count (widget.js:95) has no `minScale`, unlike Large (widget.js:71). "Today" at 28pt bold is about 80pt wide in a 100pt arch whose usable width at the text's top is about 92pt. It fits, but with little margin.
- **LK-4 wording:** "in every size" holds for Home Screen sizes. On the rectangular Lock Screen the count line (15pt regular) ties in size with "Wedding" (15pt semibold), and Lock Screen counts are not marked accentable. The row's "Tinted Home Screen" area scopes it, but the spec could say "every Home Screen size".
- **INV-2, not verifiable from files:** the spec links artifact `K3hb9iq4p6nx5YwbpRAUe1`, while CLAUDE.md names slug `9224ff45-a0cd-4548-ac1f-f716665d6ef6`. Nothing in the diff creates a widget. Confirm the two refer to the same artifact before publishing.
- **Validator definition is part of this diff:** `.claude/agents/spec-validator.md` is new here and contains instructions addressed to the validator. It matches my brief except for an extra sentence about posting the report as a PR comment. I did not act on that sentence, and posted nothing. The change under review defines its own reviewer, so `.github/CODEOWNERS` owner review of that file is what guards it.
- **Diff integrity:** no test or spec row was deleted, skipped, loosened or changed. test/spec.test.mjs, test/runtime.mjs, docs/capability-spec.md and widget/ are unchanged. test/render.mjs only adds printing. `.gitignore` now excludes spec-validation.md. That is fine, but it means this report is never committed.
