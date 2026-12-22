# Edit the Love Story, FAQs, Wedding Attire and Things To Do text in the admin page

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The Site details admin screen now has labelled forms for the Love Story, the FAQs, Wedding Attire and Things To Do (spec WS-AD-8), saved in D1 next to the schedule and wedding party. The Worker serves Home, FAQs, Attire and Things To Do from them, and their text files are removed from `site/content/` (the couple's names, dates and place stay in code). The old text stays in Git history.

The Site details forms no longer show spare blank rows: each form has an "Add row" button instead, and a row added but left empty is ignored when saving.
