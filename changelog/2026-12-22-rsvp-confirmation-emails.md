# Send RSVP confirmation emails and notices to the couple

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

When a party signs up or changes its answers, the Worker emails the party a confirmation and emails the couple a notice, through Resend. Sending is off until the Worker secret `RESEND_API_KEY` is added, and a failed or refused email never undoes a sign-up. A new admin Emails screen holds the notice addresses, a reply-to address and the wording of the confirmation (so Jenna can edit it), with a preview and a test to the admin's own address. The Parties screen shows whether each confirmation went out and can send it again. Limits keep the form from being used to mail strangers. Migration 0007 adds an `email_log` table (structure only). Spec rows WS-RS-9, WS-RS-10, WS-AD-4 and WS-AD-5 are updated and WS-RS-13 to 16 and WS-AD-10 are added.
