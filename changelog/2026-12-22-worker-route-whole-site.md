# Run the Worker in front of the whole domain for the guest passcode

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (validator PR)

The deploy workflow now routes every address of thecampbellwedding2027.com (`/*`, not only `/api/*`) to the Worker, which holds the guest passcode gate (spec WS-GT-1), and its live check accepts the gate's 401 answer. Merge only after the passcode pull request (#51) is on `main`: with the old Worker on `/*`, static pages would answer 404.
