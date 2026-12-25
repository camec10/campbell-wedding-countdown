# Roadmap

Ideas for the wedding website that are worth knowing about. Nothing here is approved or built until a pull request says so, and the order can change. There are no dates: **Now** is what is wanted soonest, **Next** comes after it, and **Later** is parked until it matters. What is already built is in `CHANGELOG.md`; what the site must do is in `docs/capability-spec.md`.

## Now

- **A private test site.** A second copy of the site at `dev.thecampbellwedding2027.com`, with its own made-up data, photo storage and passcode, visible only to Cameron and Jenna. Changes would show up there first, and the live site would update only after one approval. Wanted before the invitations go out in January 2027. Designed but not built.

## Next

- **Editable guest-page sentences.** The Vendors intro line, the RSVP intro, the "coming soon" notes and the sign-in page wording are fixed in the code today. Make them editable in the admin, so wording changes don't need a pull request.
- **Easier photo uploads in admin.** Show an "Uploading..." message and disable the button while a photo sends, let several photos be added at once, let the couple tap a photo to set which part shows when it is cropped, and relax the "too small" warning for the small round vendor photos.
- **An RSVP confirmation email that matches the site.** Restyle the email with the site's fonts and gold. Many email apps don't load custom fonts, so there a close lookalike font would stand in and the gold and layout would carry the look.

## Later

- **Guests can say they can't come.** Today registering a party means everyone in it is coming. Add a per-person attending / not attending choice to the RSVP form, and update the headcount and the RSVP spec rows to match.
- **Bot protection on the RSVP lookup.** Add the Cloudflare Turnstile check on the party lookup that the spec describes (WS-SC-5). It is free and invisible, and needs site keys created in the Cloudflare dashboard when it is built.
- **Personal RSVP links.** Give each party a personal link or short code on the invitation to open its RSVP, or email a one-time confirmation link before changes are saved. It adds a little friction for guests (WS-RS-7).
- **Make the GitHub repository private.** Decided to stay public for now. Worth revisiting if private details ever have to live in the repository.

## How to add an idea

Add a bullet under Now, Next or Later in a pull request, with a bold title and one or two sentences on what it is and why it could matter. The repository is public, so word an idea as an improvement and keep private details out (WS-INV-3).

This is the only list of ideas: add new ones here, not in a separate document.
