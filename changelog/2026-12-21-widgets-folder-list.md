# Approve widgets/countdown/ and widgets/tasks/ as the widget folders

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

First of three steps to move the widgets under `widgets/`: this adds the new folders to the approved widget list and points the validator agent at them. The old `widget/` and `tasks-widget/` rows stay for now so the tests keep passing. Next, a feature PR moves the files and updates the tests, docs and self-test patches. Last, a list-only change removes the old rows.
