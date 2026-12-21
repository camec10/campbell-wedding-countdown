# Finish the widgets/ move: drop the old list rows and fix the self-test patches

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

Last of three steps. The approved widget list now names only `widgets/countdown/` and `widgets/tasks/`. The validator agent no longer mentions `widget/` or `tasks-widget/`, and the self-test patches `01-wrong-date` and `04-low-contrast` target `widgets/countdown/widget.js`.
