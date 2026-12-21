# Add Wedding Website requirements to the capability spec

- **Date:** Dec 21, 2026
- **Widget version:** No widget change
- **Validator result:** Cameron reviews (spec scope change; no widget code)

Adds a "Wedding Website" section (WS-* rows) describing the site that replaces the couple's Zola site: pages, look, RSVP, admin, hosting on Cloudflare and the rule that guest data and secrets never enter Git. No site code yet.

The spec's title and intro, INV-2's wording and the README now describe the repository as widgets plus the wedding website; INV-2 is not loosened for widgets.

The RSVP rows now follow Cameron's screenshots of Zola's name lookup, post-submit summary and the answer form (all of it, including the dietary question); only the deadline behavior is marked inferred.

Folded in Cameron's answers: domain thecampbellwedding2027.com, RSVP deadline March 14, 2027 with a proposed after-deadline rule, one whole-celebration answer instead of per-event, no plus-ones, name lookup gating kept, a no-code Guests screen, guest confirmation and couple notification emails through Resend's free plan, and the January physical invitation with one static QR code or link (no passcode-prefilled link).

Checked every Zola page against the spec (the 8 nav pages, their View and Map links, and the travel content in the FAQs): added the destination list, where View buttons go, the FAQ order and a travel-information coverage row (WS-PG-12).

No passcode (Cameron): the site is public and invitations carry only the address; guests type their name as printed on the invitation. WS-INV-4 now protects guest data through a rate-limited exact name lookup, page content moves to files in the repository, and only contact lines, deadline and questions are admin settings.
