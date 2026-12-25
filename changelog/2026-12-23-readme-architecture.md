# README: website first, architecture pictures and a refresh

- **Date:** Dec 25, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The README now leads with the wedding website, with the Claude widgets in a section of their own at the end. It has two architecture pictures drawn with icons (how the site runs, and how a change is built, checked, deployed and protected) next to the database diagram. `docs/architecture/build.mjs` draws them, with the logos of Cloudflare, GitHub, Claude, Google and Resend and simple pictograms for the rest. The text describes the site as it runs today: one Cloudflare Worker behind a guest passcode, no Cloudflare Pages.
