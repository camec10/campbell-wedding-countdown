# Add the wedding crest to the sign-in and Welcome pages

- **Date:** Dec 22, 2026
- **Widget version:** No widget change
- **Validator result:** See the pull request

New WS-PH-11. Two photo places in the admin Photos screen: the full crest, shown above the heading on the guest sign-in page, and the JC monogram, shown small above the couple's names on Welcome (Home), clear of the carousel. With nothing uploaded both pages look as before. The sign-in page shows before the passcode, so the crest alone is served without it at `GET /api/crest`; every other photo and photo list stays locked, and the admin warns that the crest is visible to anyone. A PNG with a clear background keeps its transparency. The image is stored in Cloudflare, never in Git. Built on the "Show uploaded photos on the website pages" pull request.
