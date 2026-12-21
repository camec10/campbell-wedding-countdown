# Change log entries

Every change to the widgets, the capability spec (`docs/capability-spec.md`) or the validator gets its own file here, in the same pull request: `changelog/YYYY-MM-DD-short-name.md`. One file per pull request means open pull requests never conflict on the log.

Entries are not part of the spec. Either kind of pull request (feature or validator) may add one. `CHANGELOG.md` is generated from these files (plus the older rows in `legacy-table.md`) by a GitHub Action after every merge to `main`. Don't edit it, and don't add `legacy-table.md` rows. Each entry's first heading becomes the row's Change, followed by any detail text, so keep the layout below.

Use this layout:

```
# <one-line change>

- **Date:** Mon DD, YYYY
- **Widget version:** No widget change | the published version
- **Validator result:** PASS on GitHub | See the pull request | Cameron reviews (validator PR)

<optional detail>
```

After a widget is republished from `main`, add its published version to the **Widget version** line of the entry (a one-line change to that one file).
