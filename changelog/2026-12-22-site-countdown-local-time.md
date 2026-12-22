# Count the website countdown in the visitor's own time zone

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The Home countdown now counts calendar days from the visitor's today to July 14, 2027 in their device's time zone, the same number the Wedding Countdown widget shows (205 on the evening of Dec 21, not 204). Hours, minutes and seconds count down to the visitor's next local midnight, when the days drop by one; zeros from July 14. Replaces the fixed-moment count from the previous change. WS-PG-2 and its tests updated.
