# Schedule no longer shows Map links; the admin Map link box is gone

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

The Schedule keeps each event's venue and address as plain text. The "Map link" box is removed from the admin Schedule form and the mass-update prompt. Saved events and older pasted updates that still include a map link keep working; the link is ignored. Spec row WS-PG-3 updated.

WS-INV-6 no longer lists "map links the guest clicks" as an allowed outside request.
